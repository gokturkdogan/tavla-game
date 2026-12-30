import 'server-only'
import { isAPIError } from 'better-auth/api'
import { parseCookies } from 'better-auth/cookies'
import { isLocale, localeCookie, resolveLocale } from '@/i18n/locale'
import type { ErrorKey } from '@/i18n/messages/hata'
import { loginPolicy, passwordError, passwordLength } from '@/login-policy'
import { clientIp, readFields, reply, RequestError, requireSameOrigin } from '@/server/http'
import { loginCodeMail } from '@/server/mail/login-code'
import type { Limit } from './limits'
import { writePassword } from './password'
import { readLocaleByEmail, readProfile, writeLocale, writeProfile, type Profile } from './profile'
import type { Services } from './services'

const HOUR = 60 * 60
const limits = {
  codeByIp: { name: 'kod-ip', max: 20, seconds: HOUR },
  codeWait: { name: 'kod-bekleme', max: 1, seconds: loginPolicy.resendSeconds },
  codeByEmail: { name: 'kod-adres', max: 6, seconds: HOUR },
  signInByIp: { name: 'giris-ip', max: 30, seconds: HOUR / 6 },
  // Tek adrese ağ değiştirerek yapılan şifre denemesini durdurur. Doğru şifre sayacı sıfırlar.
  signInByEmail: { name: 'giris-adres', max: 10, seconds: HOUR / 4 },
  profile: { name: 'profil', max: 20, seconds: HOUR / 6 },
} as const satisfies Record<string, Limit>

// HTML e-posta alanının kuralı, ek olarak alan adında nokta aranır.
const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/

function readEmail(value: string): string {
  const email = value.trim().toLowerCase()
  if (email.length > 254 || !EMAIL.test(email)) throw new RequestError(400, 'epostaGecersiz')
  return email
}

const cookieLocale = (headers: Headers) => {
  const saved = parseCookies(headers.get('cookie') ?? '').get(localeCookie)
  return isLocale(saved) ? saved : undefined
}

/** `POST /api/giris/kod`. Adresin kayıtlı olup olmadığı yanıttan, süreden veya sınırdan anlaşılmaz. */
export async function requestCode({ auth, database, limiter, mailer, baseUrl }: Services, request: Request): Promise<Response> {
  requireSameOrigin(request, baseUrl)
  const email = readEmail((await readFields(request, ['eposta'])).eposta)
  if (!mailer) throw new RequestError(503, 'girisKapali')
  await limiter.take(limits.codeByIp, clientIp(request.headers))
  await limiter.take(limits.codeWait, email)
  await limiter.take(limits.codeByEmail, email)
  await limiter.prune()

  const code = await auth.api.createVerificationOTP({ body: { email, type: 'sign-in' } })
  // Hesap hangi dildeyse e-posta da o dildedir. Yeni adreste kayıt ekranının dili geçer.
  const locale = await readLocaleByEmail(database, email) ?? resolveLocale(cookieLocale(request.headers), request.headers.get('accept-language'))
  try {
    await mailer(loginCodeMail(email, code, locale))
  } catch {
    await limiter.release(limits.codeWait, email)
    throw new RequestError(502, 'postaGitmedi')
  }
  return reply({ tamam: true })
}

const codeErrors: Readonly<Record<string, ErrorKey>> = {
  INVALID_OTP: 'kodYanlis',
  OTP_EXPIRED: 'kodSuresi',
  TOO_MANY_ATTEMPTS: 'kodHakki',
}

/**
 * `POST /api/kayit`. Kod adresin sahibini kanıtlar, şifre onunla birlikte yazılır. Kayıtlı adreste şifre yenilenmiş olur,
 * böylece şifresini unutan ve şifreden önce üye olan oyuncu da aynı yoldan girer. Kod doğrulanmadan hiçbir hesap açılmaz.
 */
export async function register({ auth, database, limiter, baseUrl }: Services, request: Request): Promise<Response> {
  requireSameOrigin(request, baseUrl)
  const { eposta, kod, sifre } = await readFields(request, ['eposta', 'kod', 'sifre'])
  const email = readEmail(eposta)
  // Şifre koddan önce denetlenir, yoksa kısa şifre tek kullanımlık kodu harcardı.
  const problem = passwordError(sifre)
  if (problem) throw new RequestError(400, problem)
  if (!/^\d+$/.test(kod) || kod.length !== loginPolicy.codeLength) throw new RequestError(400, 'kodEksik')
  await limiter.take(limits.signInByIp, clientIp(request.headers))
  try {
    const { headers, response } = await auth.api.signInEmailOTP({ body: { email, otp: kod }, headers: request.headers, returnHeaders: true })
    await writePassword(database, response.user.id, sifre, response.token)
    await limiter.release(limits.signInByEmail, email)
    return reply({ tamam: true }, 200, headers)
  } catch (error) {
    const key = isAPIError(error) ? codeErrors[String(error.body?.code)] : undefined
    if (key) throw new RequestError(400, key)
    throw error
  }
}

/** `POST /api/giris`. Kayıtsız adres, şifresiz üye ve yanlış şifre aynı yanıtı alır. Oturum belirteci yalnız HttpOnly çerezle gider. */
export async function signIn({ auth, limiter, baseUrl }: Services, request: Request): Promise<Response> {
  requireSameOrigin(request, baseUrl)
  const { eposta, sifre } = await readFields(request, ['eposta', 'sifre'])
  const email = readEmail(eposta)
  if (!sifre) throw new RequestError(400, 'sifreBos')
  if (sifre.length > passwordLength.max) throw new RequestError(400, 'girisYanlis')
  await limiter.take(limits.signInByIp, clientIp(request.headers))
  await limiter.take(limits.signInByEmail, email)
  try {
    const { headers } = await auth.api.signInEmail({ body: { email, password: sifre }, headers: request.headers, returnHeaders: true })
    await limiter.release(limits.signInByEmail, email)
    return reply({ tamam: true }, 200, headers)
  } catch (error) {
    if (isAPIError(error) && error.body?.code === 'INVALID_EMAIL_OR_PASSWORD') throw new RequestError(400, 'girisYanlis')
    throw error
  }
}

/** `POST /api/oturum`. Eskiyen oturumu ve çerezini uzatır, cihazda seçilen dili profile taşır. */
export async function refreshSession({ auth, database, baseUrl }: Services, request: Request): Promise<Response> {
  requireSameOrigin(request, baseUrl)
  const { headers, response } = await auth.api.getSession({ headers: request.headers, method: 'POST', returnHeaders: true })
  if (!response) throw new RequestError(401, 'oturumYok')
  const locale = cookieLocale(request.headers)
  if (locale) await writeLocale(database, response.user.id, locale)
  return reply({ tamam: true }, 200, headers)
}

/** `DELETE /api/oturum`. Oturum sunucuda da silinir, çalınmış çerez işe yaramaz. */
export async function signOut({ auth, baseUrl }: Services, request: Request): Promise<Response> {
  requireSameOrigin(request, baseUrl)
  const { headers } = await auth.api.signOut({ headers: request.headers, returnHeaders: true })
  return reply({ tamam: true }, 200, headers)
}

/** `PUT /api/profil`. */
export async function saveProfile(services: Services, request: Request): Promise<Response> {
  requireSameOrigin(request, services.baseUrl)
  const userId = await requireUser(services, request.headers)
  const fields = await readFields(request, ['ad', 'avatar', 'dil'])
  await services.limiter.take(limits.profile, userId)
  await writeProfile(services.database, userId, fields)
  return reply({ tamam: true })
}

/** Yalnız oturum. Maç sorgusu bununla yetinir, koltuğu olan üyenin profili de vardır. */
export async function requireSession({ auth }: Services, headers: Headers): Promise<{ readonly id: string; readonly userId: string }> {
  const session = await auth.api.getSession({ headers })
  if (!session) throw new RequestError(401, 'oturumYok')
  return { id: session.session.id, userId: session.user.id }
}

export const requireUser = async (services: Services, headers: Headers): Promise<string> => (await requireSession(services, headers)).userId

/** Eşleşme, oda ve maç rotalarının girişi. Profili bitmemiş üye buradan geçemez. */
export async function requirePlayer(services: Services, headers: Headers): Promise<{ readonly userId: string; readonly profile: Profile }> {
  const userId = await requireUser(services, headers)
  const profile = await readProfile(services.database, userId)
  if (!profile) throw new RequestError(403, 'profilEksik')
  return { userId, profile }
}

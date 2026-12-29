import 'server-only'
import { createHmac } from 'node:crypto'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { emailOTP } from 'better-auth/plugins'
import { brand } from '@/brand'
import { loginPolicy, passwordLength } from '@/login-policy'
import type { Database } from '@/server/db/client'
import { databaseErrorOf } from '@/server/db/errors'
import { account, rateLimit, session, user, verification } from '@/server/db/schema'

const DAY = 24 * 60 * 60
/** Marka adından türemez. Değişirse açık bütün oturumlar düşer. */
export const cookiePrefix = 'sedef'

export type Auth = ReturnType<typeof createAuth>

/**
 * Better Auth yalnız sunucu içinden çağrılır, HTTP uçları yayına açılmaz. Böylece e-posta değiştirme, kullanıcı güncelleme
 * ve silme gibi hazır uçlar hiç erişilebilir olmaz. Origin, istek sınırı ve posta `account/api.ts` işidir.
 */
export function createAuth({ database, secret, baseUrl }: { database: Database; secret: string; baseUrl: string }) {
  return betterAuth({
    appName: brand.name,
    baseURL: baseUrl,
    secret,
    database: drizzleAdapter(database, { provider: 'pg', schema: { user, session, account, verification, rateLimit }, transaction: true }),
    // Şifreli hesap yalnız kodla onaylanan adrese açılır (`account/password.ts`), hazır kayıt yolu kapalıdır.
    emailAndPassword: { enabled: true, disableSignUp: true, requireEmailVerification: true, minPasswordLength: passwordLength.min, maxPasswordLength: passwordLength.max },
    plugins: [emailOTP({
      otpLength: loginPolicy.codeLength,
      expiresIn: loginPolicy.codeSeconds,
      allowedAttempts: loginPolicy.attempts,
      // Altı hane düz özetle anında geri bulunur. Gizli değer olmadan veritabanındaki özet işe yaramaz.
      storeOTP: { hash: async code => createHmac('sha256', secret).update('giris-kodu:' + code).digest('base64url') },
      sendVerificationOTP: async () => { throw new Error('Kod yalnız account/api.ts üzerinden gönderilir') },
    })],
    verification: { storeIdentifier: 'hashed' },
    session: { expiresIn: 30 * DAY, updateAge: DAY, deferSessionRefresh: true },
    advanced: { cookiePrefix, useSecureCookies: baseUrl.startsWith('https:'), ipAddress: { disableIpTracking: true } },
    rateLimit: { enabled: false },
    telemetry: { enabled: false },
    // Hazır mesajlar sorgu değeri ve e-posta taşıyabilir.
    logger: { level: 'error', log: (_level, _message, ...details: unknown[]) => console.error('Kimlik hatası ·', details.map(detail => databaseErrorOf(detail)?.code).find(Boolean) ?? 'ayrıntı gizli') },
  })
}

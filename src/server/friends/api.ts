import 'server-only'
import type { Alerts, Bond, FriendAnswer, FriendBook } from '@/friends'
import { format } from '@/i18n/catalog'
import { arkadas } from '@/i18n/messages/arkadas'
import { cleanName, nameError, nameKey } from '@/profile-name'
import { requirePlayer } from '@/server/account/api'
import type { Limit } from '@/server/account/limits'
import { readAddress } from '@/server/account/profile'
import type { Services } from '@/server/account/services'
import type { Database } from '@/server/db/client'
import { databaseErrorOf } from '@/server/db/errors'
import { readJson, reply, RequestError, requireSameOrigin } from '@/server/http'
import { friendRequestMail } from '@/server/mail/friend-request'
import { UUID } from '@/server/match/command'
import { pushTo } from '@/server/push/api'
import { acceptRequest, befriend, markAlertsSeen, readAlerts, readBook, readPlayerByName, readRival, removeBond } from './store'

const DAY = 24 * 60 * 60
const limits = {
  change: { name: 'arkadas', max: 60, seconds: 10 * 60 },
  request: { name: 'arkadas-istek', max: 30, seconds: DAY },
  /** Reddedilen isteğin tekrarını durdurur. */
  requestByPair: { name: 'arkadas-ikili', max: 3, seconds: DAY },
  mailByPair: { name: 'arkadas-posta-ikili', max: 1, seconds: DAY },
  mailByReceiver: { name: 'arkadas-posta-alici', max: 10, seconds: DAY },
  /** Gmail hesabının günlük hakkı giriş kodlarıyla ortaktır. İstekler o hakkı tüketemez. */
  mailTotal: { name: 'arkadas-posta-toplam', max: 200, seconds: DAY },
} as const satisfies Record<string, Limit>

type Handler = (services: Services, request: Request) => Promise<Response>
type ItemHandler = (services: Services, request: Request, id: string) => Promise<Response>

const answer = async (database: Database, userId: string, bond: Bond): Promise<Response> =>
  reply({ bond, book: await readBook(database, userId) } satisfies FriendAnswer)

/** `GET /api/arkadaslar`. */
export const getFriends: Handler = async (services, request) => {
  const { userId } = await requirePlayer(services, request.headers)
  return reply(await readBook(services.database, userId) satisfies FriendBook)
}

/** Gövde ya yazılan adı (`ad`) ya da birlikte oynanan maçı (`mac`) taşır. Kullanıcı kimliği istemciden alınmaz. */
async function readOther(database: Database, request: Request, userId: string): Promise<string> {
  const [entry, ...rest] = Object.entries(await readJson(request))
  const [field, value] = entry ?? []
  if (rest.length > 0 || typeof value !== 'string' || (field !== 'ad' && field !== 'mac')) throw new RequestError(400, 'beklenmeyen')
  if (field === 'mac') {
    const rivalId = UUID.test(value) ? await readRival(database, value, userId) : null
    if (!rivalId) throw new RequestError(404, 'macYok')
    return rivalId
  }
  const name = cleanName(value)
  const otherId = nameError(name) ? null : await readPlayerByName(database, nameKey(name))
  if (!otherId) throw new RequestError(404, 'oyuncuYok')
  if (otherId === userId) throw new RequestError(400, 'kendinOlmaz')
  return otherId
}

/** Sınır dolduysa veya posta gitmezse yalnız e-posta atlanır, istek ve bildirim durur. */
async function mailRequest({ database, limiter, mailer }: Services, userId: string, name: string, otherId: string): Promise<void> {
  if (!mailer) return
  try {
    await limiter.take(limits.mailByPair, `${userId}:${otherId}`)
    await limiter.take(limits.mailByReceiver, otherId)
    await limiter.take(limits.mailTotal, '')
    const address = await readAddress(database, otherId)
    if (address) await mailer(friendRequestMail(address.email, name, address.locale))
  } catch (error) {
    // Gönderim hatasını `mailer` kendisi yazar.
    const code = databaseErrorOf(error)?.code
    if (code) console.error('İstek e-postası hazırlanamadı ·', code)
  }
}

/** `POST /api/arkadaslar`. */
export const postFriend: Handler = async (services, request) => {
  requireSameOrigin(request, services.baseUrl)
  const { userId, profile } = await requirePlayer(services, request.headers)
  const { database, limiter, notify, later } = services
  await limiter.take(limits.change, userId)
  const otherId = await readOther(database, request, userId)
  await limiter.take(limits.request, userId)
  await limiter.take(limits.requestByPair, `${userId}:${otherId}`)
  const { bond, changed } = await befriend(database, userId, otherId)
  if (changed) notify({ type: 'friend', userId: otherId })
  if (changed && bond === 'sent') {
    later(mailRequest(services, userId, profile.name, otherId))
    later(pushTo(services, otherId, locale => ({ text: format(locale, arkadas[locale].istekGeldi, { ad: profile.name }), path: '/profil?bolum=arkadaslar' })))
  }
  return answer(database, userId, bond)
}

/** Var olan bağı değiştiren istek. `work` haber verilecek öteki oyuncuyu döndürür. */
const change = (bond: Bond, work: (database: Database, userId: string, id: string) => Promise<string | null>): ItemHandler => async (services, request, id) => {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(limits.change, userId)
  if (!UUID.test(id)) throw new RequestError(404, 'istekBitti')
  const otherId = await work(services.database, userId, id)
  if (otherId) services.notify({ type: 'friend', userId: otherId })
  return answer(services.database, userId, bond)
}

/** `PUT /api/arkadaslar/{id}`. Gelen isteği kabul eder. */
export const putFriend = change('friends', acceptRequest)
/** `DELETE /api/arkadaslar/{id}`. Reddeder, geri çeker veya arkadaşlığı bitirir. */
export const deleteFriend = change('none', removeBond)

/** `PUT /api/bildirimler`. Panel açılınca kabul haberleri görülmüş sayılır. */
export const putAlerts: Handler = async (services, request) => {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(limits.change, userId)
  await markAlertsSeen(services.database, userId)
  return reply({ alerts: await readAlerts(services.database, userId) } satisfies Alerts)
}

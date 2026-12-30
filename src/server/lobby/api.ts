import 'server-only'
import type { LobbyNews } from '@/friends'
import { format } from '@/i18n/catalog'
import { bildirim } from '@/i18n/messages/bildirim'
import type { Place } from '@/play/match-view'
import { parseCode } from '@/room-code'
import { requirePlayer } from '@/server/account/api'
import type { Limit } from '@/server/account/limits'
import type { Services } from '@/server/account/services'
import type { Database } from '@/server/db/client'
import { findOther, readAlerts } from '@/server/friends/store'
import { clientIp, readFields, reply, RequestError, requireSameOrigin } from '@/server/http'
import { UUID } from '@/server/match/command'
import { pushTo } from '@/server/push/api'
import { readPlace } from './place'
import { joinQueue, leaveWait, refreshQueue } from './queue'
import { acceptInvite, declineInvite, invitePlayer, joinRoom, openRoom } from './rooms'

const MINUTES = 60
const limits = {
  lobby: { name: 'lobi', max: 60, seconds: MINUTES },
  room: { name: 'oda', max: 10, seconds: 10 * MINUTES },
  /** Yanlış ve doğru denemeler birlikte sayılır. 11 milyar kod bu hızla denenerek bulunamaz. */
  codeByUser: { name: 'davet', max: 10, seconds: 10 * MINUTES },
  codeByIp: { name: 'davet-ip', max: 40, seconds: 10 * MINUTES },
  invite: { name: 'cagri', max: 30, seconds: 10 * MINUTES },
  /** Reddedilen davetin tekrarını durdurur. */
  inviteByPair: { name: 'cagri-ikili', max: 5, seconds: 10 * MINUTES },
} as const satisfies Record<string, Limit>

type Handler = (services: Services, request: Request) => Promise<Response>
type ItemHandler = (services: Services, request: Request, id: string) => Promise<Response>

/** Yer değiştiren istek: kendi kökü, oturum, tamam profil ve ortak sınır. */
const change = (work: (services: Services, userId: string) => Promise<Place>): Handler => async (services, request) => {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(limits.lobby, userId)
  return reply({ place: await work(services, userId) })
}

async function replyNews(database: Database, userId: string): Promise<Response> {
  const [place, alerts] = await Promise.all([readPlace(database, userId), readAlerts(database, userId)])
  return reply({ place, alerts } satisfies LobbyNews)
}

/** `GET /api/lobby`. Oyuncunun yeri ve zilin satırları. Yalnız okur, bekleyen ekran bunu düzenli sorar. */
export const getLobby: Handler = async (services, request) => {
  const { userId } = await requirePlayer(services, request.headers)
  return replyNews(services.database, userId)
}

/** `POST /api/lobby/queue`. */
export const postQueue = change(({ database, notify }, userId) => joinQueue(database, userId, notify))
/** `PUT /api/lobby/queue`. */
export const putQueue = change(({ database }, userId) => refreshQueue(database, userId))
/** `DELETE /api/lobby`. Kuyruktan veya odadan çıkar. */
export const deletePlace = change(({ database, notify }, userId) => leaveWait(database, userId, notify))

/** `POST /api/lobby/room`. */
export const postRoom: Handler = async (services, request) => {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(limits.room, userId)
  return reply(await openRoom(services.database, services.digest, userId, services.notify))
}

/** `POST /api/lobby/join`. Kod gövdede gelir, adres satırına ve sunucu kaydına düşmez. */
export const postJoin: Handler = async (services, request) => {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  const code = parseCode((await readFields(request, ['code'])).code)
  if (!code) throw new RequestError(400, 'davetEksik')
  await services.limiter.take(limits.codeByIp, clientIp(request.headers))
  await services.limiter.take(limits.codeByUser, userId)
  return reply({ place: await joinRoom(services.database, services.digest, userId, code, services.notify) })
}

/** Kabul davet edene, oyunu kapatmış olsa da ulaşır. Maçın saati işlemeye başlamıştır. */
const tellAccepted = (services: Services, ownerId: string, name: string, place: Place) => {
  if (place.kind === 'match') services.later(pushTo(services, ownerId, locale => ({ text: format(locale, bildirim[locale].davetKabul, { ad: name }), path: `/mac/${place.id}` })))
}

/** `POST /api/lobby/invite`. Adı verilen oyuncuyu maça çağırır, arkadaş olması gerekmez. Onun daveti zaten bekliyorsa maç hemen başlar. */
export const postInvite: Handler = async (services, request) => {
  requireSameOrigin(request, services.baseUrl)
  const { userId, profile } = await requirePlayer(services, request.headers)
  const { database, limiter, notify, later } = services
  await limiter.take(limits.lobby, userId)
  const guestId = await findOther(database, (await readFields(request, ['ad'])).ad, userId)
  await limiter.take(limits.invite, userId)
  await limiter.take(limits.inviteByPair, `${userId}:${guestId}`)
  const { place, fresh } = await invitePlayer(database, userId, guestId, notify)
  if (fresh) later(pushTo(services, guestId, locale => ({ text: format(locale, bildirim[locale].davetEtti, { ad: profile.name }), path: '/' })))
  else tellAccepted(services, guestId, profile.name, place)
  return reply({ place })
}

/** Gelen davete yanıt. Zil ve yer birlikte döner, ikisi de değişmiş olabilir. */
const answer = (work: (services: Services, userId: string, id: string, name: string) => Promise<void>): ItemHandler => async (services, request, id) => {
  requireSameOrigin(request, services.baseUrl)
  const { userId, profile } = await requirePlayer(services, request.headers)
  await services.limiter.take(limits.lobby, userId)
  if (!UUID.test(id)) throw new RequestError(410, 'davetBitti')
  await work(services, userId, id, profile.name)
  return replyNews(services.database, userId)
}

/** `PUT /api/lobby/invite/{id}`. Maçı başlatır. */
export const putInvite = answer(async (services, userId, id, name) => {
  const { place, ownerId } = await acceptInvite(services.database, userId, id, services.notify)
  if (ownerId) tellAccepted(services, ownerId, name, place)
})
/** `DELETE /api/lobby/invite/{id}`. Nedeni davet edene söylenmez. */
export const deleteInvite = answer(({ database, notify }, userId, id) => declineInvite(database, userId, id, notify))

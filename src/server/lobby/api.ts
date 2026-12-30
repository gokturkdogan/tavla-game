import 'server-only'
import type { LobbyNews } from '@/friends'
import type { Place } from '@/play/match-view'
import { parseCode } from '@/room-code'
import { requirePlayer } from '@/server/account/api'
import type { Limit } from '@/server/account/limits'
import type { Services } from '@/server/account/services'
import { readAlerts } from '@/server/friends/store'
import { clientIp, readFields, reply, RequestError, requireSameOrigin } from '@/server/http'
import { readPlace } from './place'
import { joinQueue, leaveWait, refreshQueue } from './queue'
import { joinRoom, openRoom } from './rooms'

const MINUTES = 60
const limits = {
  lobby: { name: 'lobi', max: 60, seconds: MINUTES },
  room: { name: 'oda', max: 10, seconds: 10 * MINUTES },
  /** Yanlış ve doğru denemeler birlikte sayılır. 11 milyar kod bu hızla denenerek bulunamaz. */
  codeByUser: { name: 'davet', max: 10, seconds: 10 * MINUTES },
  codeByIp: { name: 'davet-ip', max: 40, seconds: 10 * MINUTES },
} as const satisfies Record<string, Limit>

type Handler = (services: Services, request: Request) => Promise<Response>

/** Yer değiştiren istek: kendi kökü, oturum, tamam profil ve ortak sınır. */
const change = (work: (services: Services, userId: string) => Promise<Place>): Handler => async (services, request) => {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(limits.lobby, userId)
  return reply({ place: await work(services, userId) })
}

/** `GET /api/lobby`. Oyuncunun yeri ve zilin satırları. Yalnız okur, bekleyen ekran bunu düzenli sorar. */
export const getLobby: Handler = async (services, request) => {
  const { userId } = await requirePlayer(services, request.headers)
  const [place, alerts] = await Promise.all([readPlace(services.database, userId), readAlerts(services.database, userId)])
  return reply({ place, alerts } satisfies LobbyNews)
}

/** `POST /api/lobby/queue`. */
export const postQueue = change(({ database, notify }, userId) => joinQueue(database, userId, notify))
/** `PUT /api/lobby/queue`. */
export const putQueue = change(({ database }, userId) => refreshQueue(database, userId))
/** `DELETE /api/lobby`. Kuyruktan veya odadan çıkar. */
export const deletePlace = change(({ database }, userId) => leaveWait(database, userId))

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

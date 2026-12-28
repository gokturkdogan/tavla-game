import 'server-only'
import { requirePlayer } from '@/server/account/api'
import type { Limit } from '@/server/account/limits'
import type { Services } from '@/server/account/services'
import { readJson, reply, RequestError, requireSameOrigin } from '@/server/http'
import { readRematch, voteRematch } from '@/server/lobby/rematch'
import { parseCommand, UUID } from './command'
import { runCommand } from './run'
import { readMatchView, readSeating } from './view'

/** Bir turda en çok iki komut gerekir, pay iki sekme ve yeniden denemeler içindir. */
const commandLimit = { name: 'mac-komut', max: 120, seconds: 60 } as const satisfies Limit

const notFound = () => new RequestError(404, 'macYok')

/** Beklerken istek iki saniyede bir yenilenir. */
const rematchLimit = { name: 'rovans', max: 90, seconds: 60 } as const satisfies Limit

/** `GET /api/matches/{id}`. Süre dolmuş olsa bile yazmaz, istemci `checkTimeout` gönderir. Biten maçta rövanş durumu da gelir. */
export async function getMatch(services: Services, request: Request, matchId: string): Promise<Response> {
  const { userId } = await requirePlayer(services, request.headers)
  const seating = UUID.test(matchId) && await readSeating(services.database, matchId, userId)
  if (!seating) throw notFound()
  const match = await readMatchView(services.database, matchId, seating)
  return reply({ match, rematch: match.ending && await readRematch(services.database, matchId, seating.seat) })
}

/** `POST /api/matches/{id}/rematch`. İstek ekranda beklerken yenilenir, `accept: false` geri çeker. */
export async function postRematch(services: Services, request: Request, matchId: string): Promise<Response> {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(rematchLimit, userId)
  const { accept, ...extra } = await readJson(request)
  if (typeof accept !== 'boolean' || Object.keys(extra).length > 0) throw new RequestError(400, 'beklenmeyen')
  const seating = UUID.test(matchId) && await readSeating(services.database, matchId, userId)
  if (!seating) throw notFound()
  return reply({ rematch: await voteRematch(services.database, matchId, seating.seat, accept) })
}

/** `POST /api/matches/{id}/commands`. Ret yanıtı da güncel maçı taşır, istemci ayrıca sormadan eşitlenir. */
export async function postCommand(services: Services, request: Request, matchId: string): Promise<Response> {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(commandLimit, userId)
  const command = parseCommand(await readJson(request))
  if (!command) throw new RequestError(400, 'beklenmeyen')
  const outcome = UUID.test(matchId) ? await runCommand(services.database, matchId.toLowerCase(), userId, command) : null
  if (!outcome) throw notFound()
  const { match, refusal } = outcome
  return refusal ? reply({ hata: refusal, match }, refusal === 'hamleGecersiz' ? 422 : 409) : reply({ match })
}

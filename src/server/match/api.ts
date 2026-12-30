import 'server-only'
import type { Profiles } from '@/friends'
import { MAX_FRAMES } from '@/play/playback'
import type { MatchNews } from '@/play/match-view'
import { requirePlayer, requireUser } from '@/server/account/api'
import type { Limit } from '@/server/account/limits'
import type { Services } from '@/server/account/services'
import { readBond, readRival } from '@/server/friends/store'
import { readJson, reply, RequestError, requireSameOrigin } from '@/server/http'
import { readRematch, voteRematch } from '@/server/lobby/rematch'
import { parseCommand, UUID } from './command'
import { readHistory, readStandings } from './history'
import { runCommand } from './run'
import { readEvents, readMatchView, readSays, readSeating, readTreats, readVersion } from './view'

/** Bir turda en çok iki komut gerekir, pay iki sekme ve yeniden denemeler içindir. */
const commandLimit = { name: 'mac-komut', max: 120, seconds: 60 } as const satisfies Limit

const notFound = () => new RequestError(404, 'macYok')

/** Beklerken istek iki saniyede bir yenilenir. */
const rematchLimit = { name: 'rovans', max: 90, seconds: 60 } as const satisfies Limit

/**
 * `GET /api/matches/{id}?after=N&ikram=K&soz=S`. N ekranın bildiği son sürüm, K gördüğü ikram, S duyduğu söz sayısıdır. Değişiklik yoksa tek sorguyla küçük yanıt döner.
 * Süre dolmuş olsa bile yazmaz, istemci `checkTimeout` gönderir. Biten maçta rövanş durumu da gelir.
 */
export async function getMatch(services: Services, request: Request, matchId: string): Promise<Response> {
  const { database } = services
  const userId = await requireUser(services, request.headers)
  const version = UUID.test(matchId) ? await readVersion(database, matchId, userId) : null
  if (!version) throw notFound()
  const params = new URL(request.url).searchParams
  const known = Number(params.get('after') ?? Number.NaN)
  const rematch = version.finished ? { rematch: await readRematch(database, matchId, version.seat) } : {}
  if (known === version.revision) {
    // İkram ve söz sürümü değiştirmez, sayıları ayrıca karşılaştırılır. Parametresiz istek onları sormamıştır.
    const differs = (name: string, count: number) => params.has(name) && Number(params.get(name)) !== count
    const treats = differs('ikram', version.treats) ? { treats: await readTreats(database, matchId) } : {}
    const says = differs('soz', version.says) ? { says: await readSays(database, matchId) } : {}
    return reply({ revision: known, remainingMs: version.remainingMs, ...treats, ...says, ...rematch } satisfies MatchNews)
  }

  const match = await readMatchView(database, matchId, (await readSeating(database, matchId, userId))!)
  const missed = match.revision - known
  const events = missed > 0 && missed <= MAX_FRAMES ? { events: await readEvents(database, matchId, known, match.revision) } : {}
  return reply({ revision: match.revision, remainingMs: match.remainingMs, match, ...events, ...rematch } satisfies MatchNews)
}

/** `GET /api/matches?after=ID`. Yalnız isteyenin biten maçları, `after` son görülen maçtır. */
export async function getHistory(services: Services, request: Request): Promise<Response> {
  const userId = await requireUser(services, request.headers)
  const after = new URL(request.url).searchParams.get('after')
  if (after !== null && !UUID.test(after)) throw new RequestError(400, 'beklenmeyen')
  return reply(await readHistory(services.database, userId, after))
}

/** `GET /api/matches/{id}/players`. İki oyuncunun karnesi ve arkadaşlıkları, yalnız maçın katılımcısına. Biten maçta da açılır. */
export async function getPlayers(services: Services, request: Request, matchId: string): Promise<Response> {
  const userId = await requireUser(services, request.headers)
  const { database } = services
  const rivalId = UUID.test(matchId) ? await readRival(database, matchId, userId) : null
  if (!rivalId) throw notFound()
  const [standings, bond] = await Promise.all([readStandings(database, matchId, userId), readBond(database, userId, rivalId)])
  return reply({ standings: standings!, bond } satisfies Profiles)
}

/** `POST /api/matches/{id}/rematch`. İstek ekranda beklerken yenilenir, `accept: false` geri çeker. Bekleyen ekran başka sorgu yapmaz, son sözler de bununla gelir. */
export async function postRematch(services: Services, request: Request, matchId: string): Promise<Response> {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(rematchLimit, userId)
  const { accept, ...extra } = await readJson(request)
  if (typeof accept !== 'boolean' || Object.keys(extra).length > 0) throw new RequestError(400, 'beklenmeyen')
  const seating = UUID.test(matchId) && await readSeating(services.database, matchId, userId)
  if (!seating) throw notFound()
  const id = matchId.toLowerCase()
  const rematch = await voteRematch(services.database, id, seating.seat, accept, services.notify)
  return reply({ rematch, says: await readSays(services.database, id) } satisfies Pick<MatchNews, 'rematch' | 'says'>)
}

/** `POST /api/matches/{id}/commands`. Ret yanıtı da güncel maçı taşır, istemci ayrıca sormadan eşitlenir. */
export async function postCommand(services: Services, request: Request, matchId: string): Promise<Response> {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(commandLimit, userId)
  const command = parseCommand(await readJson(request))
  if (!command) throw new RequestError(400, 'beklenmeyen')
  const outcome = UUID.test(matchId) ? await runCommand(services.database, matchId.toLowerCase(), userId, command, services.notify) : null
  if (!outcome) throw notFound()
  const { match, refusal } = outcome
  return refusal ? reply({ hata: refusal, match }, refusal === 'hamleGecersiz' ? 422 : 409) : reply({ match })
}

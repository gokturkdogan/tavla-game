import 'server-only'
import { isItemId, isTreatId, isWearKind, wearKindOf } from '@/shop'
import { requirePlayer } from '@/server/account/api'
import type { Limit } from '@/server/account/limits'
import type { Services } from '@/server/account/services'
import { readFields, reply, RequestError, requireSameOrigin } from '@/server/http'
import { UUID } from '@/server/match/command'
import { takeItem, wear } from './store'
import { serveTreat } from './treats'

const shopLimit = { name: 'dukkan', max: 60, seconds: 600 } as const satisfies Limit
const treatLimit = { name: 'ikram', max: 20, seconds: 60 } as const satisfies Limit

const invalid = () => new RequestError(400, 'beklenmeyen')

/** `POST /api/dukkan`. Ürünü alır ve takar. Fiyatı sunucu bilir, istemci yalnız ürünü söyler. */
export async function postItem(services: Services, request: Request): Promise<Response> {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(shopLimit, userId)
  const { urun } = await readFields(request, ['urun'])
  if (!isItemId(urun)) throw invalid()
  return reply(await takeItem(services.database, userId, urun))
}

/** `PUT /api/dukkan`. `yer` çerçeve, isim efekti, pul takımı veya zardır. Alınmış ürünü oraya takar, boş metin çıkarır. */
export async function putLook(services: Services, request: Request): Promise<Response> {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(shopLimit, userId)
  const { yer, urun } = await readFields(request, ['yer', 'urun'])
  const item = urun === '' ? null : urun
  if (!isWearKind(yer) || (item !== null && (!isItemId(item) || wearKindOf(item) !== yer))) throw invalid()
  return reply(await wear(services.database, userId, yer, item))
}

/** `POST /api/matches/{id}/treats`. `to` ikramın önüne konacağı oyuncudur, altını her zaman isteyen öder. */
export async function postTreat(services: Services, request: Request, matchId: string): Promise<Response> {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(treatLimit, userId)
  const { commandId, item, to } = await readFields(request, ['commandId', 'item', 'to'])
  if (!UUID.test(commandId) || !isTreatId(item) || (to !== 'me' && to !== 'rival')) throw invalid()
  const served = UUID.test(matchId) ? await serveTreat(services.database, matchId.toLowerCase(), userId, commandId, { item, gift: to === 'rival' }, services.notify) : null
  if (!served) throw new RequestError(404, 'macYok')
  return reply(served)
}

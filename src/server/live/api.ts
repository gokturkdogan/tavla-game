import 'server-only'
import type { Topic } from '@/live/notice'
import { requirePlayer } from '@/server/account/api'
import type { Limit } from '@/server/account/limits'
import type { Services } from '@/server/account/services'
import { readJson, reply, RequestError, requireSameOrigin } from '@/server/http'
import { UUID } from '@/server/match/command'
import { readSeating } from '@/server/match/view'
import { channelOf } from './notify'

/** Ekran açılışı ve 15 dakikada bir yenileme. Pay, sık kopan bağlantı içindir. */
const grantLimit = { name: 'canli-izin', max: 30, seconds: 60 } as const satisfies Limit

function parseTopic({ type, id, ...extra }: Record<string, unknown>): Topic | null {
  if (Object.keys(extra).length > 0) return null
  if (type === 'place' && id === undefined) return { type }
  return type === 'match' && typeof id === 'string' ? { type, id } : null
}

/** `POST /api/live`. Üyelik burada denetlenir: izin yalnız oyuncunun kendi kanalı veya koltuğu olan tek maç içindir. */
export async function postGrant(services: Services, request: Request): Promise<Response> {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(grantLimit, userId)
  const topic = parseTopic(await readJson(request))
  if (!topic) throw new RequestError(400, 'beklenmeyen')
  if (topic.type === 'match' && !(UUID.test(topic.id) && await readSeating(services.database, topic.id, userId))) throw new RequestError(404, 'macYok')
  if (!services.provider) return reply({ grant: null })
  const channel = channelOf(topic.type === 'match' ? { type: 'match', id: topic.id.toLowerCase() } : topic, userId, services.digest)
  return reply({ grant: { channel, token: services.provider.grant(channel) } })
}

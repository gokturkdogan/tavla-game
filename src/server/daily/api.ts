import 'server-only'
import type { Opened } from '@/daily'
import { requirePlayer } from '@/server/account/api'
import type { Limit } from '@/server/account/limits'
import type { Services } from '@/server/account/services'
import { reply, requireSameOrigin } from '@/server/http'
import { openChest } from './store'

const dailyLimit = { name: 'gunluk', max: 30, seconds: 600 } as const satisfies Limit

/** `POST /api/gunluk`. Gövdesizdir: günü, seriyi ve hediyeyi sunucu bilir. */
export async function postDaily(services: Services, request: Request): Promise<Response> {
  requireSameOrigin(request, services.baseUrl)
  const { userId } = await requirePlayer(services, request.headers)
  await services.limiter.take(dailyLimit, userId)
  return reply(await openChest(services.database, userId) satisfies Opened)
}

import 'server-only'
import type { Locale } from '@/i18n/locale'
import type { PushMessage } from '@/push'
import { requireSession } from '@/server/account/api'
import type { Limit } from '@/server/account/limits'
import type { Services } from '@/server/account/services'
import { databaseErrorOf } from '@/server/db/errors'
import { readFields, reply, RequestError, requireSameOrigin } from '@/server/http'
import { readTarget } from './sender'
import { forgetTarget, readDevices, removeDevice, saveDevice } from './store'

const DAY = 24 * 60 * 60
const limits = {
  change: { name: 'cihaz', max: 30, seconds: 60 * 60 },
  /** Çok sayıda oyuncu birleşse de telefon susmak bilmez hale gelmez. */
  receive: { name: 'cihaz-bildirim', max: 20, seconds: DAY },
} as const satisfies Record<string, Limit>

/** `PUT /api/cihaz`. Bu oturumun cihazı oyun kapalıyken de haber alır. */
export async function putDevice(services: Services, request: Request): Promise<Response> {
  requireSameOrigin(request, services.baseUrl)
  const { id, userId } = await requireSession(services, request.headers)
  await services.limiter.take(limits.change, userId)
  const target = readTarget(await readFields(request, ['endpoint', 'p256dh', 'auth']))
  if (!target || !services.push) throw new RequestError(400, 'beklenmeyen')
  try {
    await saveDevice(services.database, id, target)
  } catch (error) {
    // Oturum tam bu sırada kapandı.
    if (databaseErrorOf(error)?.code === '23503') throw new RequestError(401, 'oturumYok')
    throw error
  }
  return reply({ tamam: true })
}

/** `DELETE /api/cihaz`. Çıkış yapınca kayıt oturumla birlikte zaten silinir. */
export async function deleteDevice(services: Services, request: Request): Promise<Response> {
  requireSameOrigin(request, services.baseUrl)
  const { id, userId } = await requireSession(services, request.headers)
  await services.limiter.take(limits.change, userId)
  await removeDevice(services.database, id)
  return reply({ tamam: true })
}

/** Oyuncunun izin verdiği bütün cihazlara gönderir. Hiç atmaz, `later` ile yanıttan sonraya bırakılır. */
export async function pushTo({ database, limiter, push }: Services, userId: string, compose: (locale: Locale) => Omit<PushMessage, 'locale'>): Promise<void> {
  if (!push) return
  // Adres cihazı tanıtır, kayda yalnız hatanın türü yazılır.
  const report = (error: unknown) => {
    if (error instanceof RequestError) return
    const code = databaseErrorOf(error)?.code
    console.error('Telefon bildirimi gönderilemedi ·', code ?? (error instanceof Error ? (/^HTTP \d+$/.test(error.message) ? error.message : error.name) : 'bilinmiyor'))
  }
  try {
    const devices = await readDevices(database, userId)
    if (devices.length === 0) return
    await limiter.take(limits.receive, userId)
    await Promise.all(devices.map(async ({ locale, ...target }) => {
      try {
        const alive = await push.send(target, JSON.stringify({ ...compose(locale), locale } satisfies PushMessage))
        if (!alive) await forgetTarget(database, target)
      } catch (error) {
        report(error)
      }
    }))
  } catch (error) {
    report(error)
  }
}

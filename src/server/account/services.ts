import 'server-only'
import { after } from 'next/server'
import { getDatabase, type Database } from '@/server/db/client'
import { createDigest, type Digest } from '@/server/digest'
import { readAccountEnv } from '@/server/env'
import { createAbly, type Provider } from '@/server/live/ably'
import { createNotify, type Notify } from '@/server/live/notify'
import { createMailer, type Mailer } from '@/server/mail/mailer'
import { createPush, type PushSender } from '@/server/push/sender'
import { createAuth, type Auth } from './auth'
import { createLimiter, type Limiter } from './limits'

export type Services = {
  readonly database: Database
  readonly auth: Auth
  readonly limiter: Limiter
  readonly digest: Digest
  readonly mailer: Mailer | null
  /** `ABLY_API_KEY` yoksa null. Oyun o zaman yalnız sürüm sorgusuyla eşitlenir. */
  readonly provider: Provider | null
  readonly notify: Notify
  /** `VAPID_PRIVATE_KEY` yoksa null. Oyun kapalıyken telefona bildirim gitmez. */
  readonly push: PushSender | null
  /** Yanıtı bekletmeyen iş. Hatasını kendi yakalar, yanıt gittikten sonra da sürer. */
  readonly later: (work: Promise<void>) => void
  readonly baseUrl: string
}

let services: Services | undefined

/** İlk istekte kurulur. Ayar eksikse `EnvError` atar, derleme sırasında ortam değişkeni gerekmez. */
export function getServices(): Services {
  if (!services) {
    const env = readAccountEnv()
    const database = getDatabase()
    const digest = createDigest(env.secret)
    const provider = createAbly(process.env.ABLY_API_KEY)
    const later = (work: Promise<void>) => after(work)
    services = {
      database,
      auth: createAuth({ database, secret: env.secret, baseUrl: env.baseUrl }),
      limiter: createLimiter(database, env.secret),
      digest,
      mailer: createMailer(env),
      provider,
      notify: createNotify(provider, digest, later),
      push: createPush(process.env.VAPID_PRIVATE_KEY, env.baseUrl),
      later,
      baseUrl: env.baseUrl,
    }
  }
  return services
}

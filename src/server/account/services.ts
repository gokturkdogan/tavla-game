import 'server-only'
import { getDatabase, type Database } from '@/server/db/client'
import { createDigest, type Digest } from '@/server/digest'
import { readAccountEnv } from '@/server/env'
import { createMailer, type Mailer } from '@/server/mail/mailer'
import { createAuth, type Auth } from './auth'
import { createLimiter, type Limiter } from './limits'

export type Services = {
  readonly database: Database
  readonly auth: Auth
  readonly limiter: Limiter
  readonly digest: Digest
  readonly mailer: Mailer | null
  readonly baseUrl: string
}

let services: Services | undefined

/** İlk istekte kurulur. Ayar eksikse `EnvError` atar, derleme sırasında ortam değişkeni gerekmez. */
export function getServices(): Services {
  if (!services) {
    const env = readAccountEnv()
    const database = getDatabase()
    services = {
      database,
      auth: createAuth({ database, secret: env.secret, baseUrl: env.baseUrl }),
      limiter: createLimiter(database, env.secret),
      digest: createDigest(env.secret),
      mailer: createMailer(env),
      baseUrl: env.baseUrl,
    }
  }
  return services
}

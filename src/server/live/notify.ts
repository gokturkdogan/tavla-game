import 'server-only'
import type { Notice, Topic } from '@/live/notice'
import type { Digest } from '@/server/digest'
import type { Provider } from './ably'

type OwnNotice = Extract<Notice, { type: 'place' | 'friend' }>

/** Commit edilmiş bir değişiklik. Oyuncunun yeri veya arkadaşları değiştiyse kime söyleneceği de gelir, kimlik mesaja yazılmaz. */
export type Change = Exclude<Notice, OwnNotice> | (OwnNotice & { readonly userId: string })

/** Yalnız commit'ten sonra çağrılır. Beklemez ve atmaz, ulaşmayan bildirim yapılmış hamleyi etkilemez. */
export type Notify = (change: Change) => void

export const silent: Notify = () => {}

/** Kullanıcı kimliği kanal adında özetlenir, sağlayıcıya ve istemciye gitmez. */
export const channelOf = (topic: Topic, userId: string, digest: Digest): string =>
  (topic.type === 'match' ? `mac:${topic.id}` : `oyuncu:${digest('kanal', userId)}`)

/** `keepAlive` yanıt gittikten sonra da işin bitmesini bekletir, sunucusuz ortamda süreç hemen dondurulur. */
export function createNotify(provider: Provider | null, digest: Digest, keepAlive: (work: Promise<void>) => void): Notify {
  if (!provider) return silent
  return change => {
    const [channel, notice]: [string, Notice] = 'userId' in change
      ? [channelOf({ type: 'place' }, change.userId, digest), { type: change.type }]
      : [channelOf({ type: 'match', id: change.id }, '', digest), change]
    keepAlive(provider.publish(channel, notice).catch((error: unknown) => {
      // Mesaj adres ve kanal taşıyabilir, yalnız türü yazılır.
      console.error('Bildirim gönderilemedi ·', error instanceof Error ? (/^HTTP \d+$/.test(error.message) ? error.message : error.name) : 'bilinmiyor')
    }))
  }
}

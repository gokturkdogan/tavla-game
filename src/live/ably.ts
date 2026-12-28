import type { BaseRealtime } from 'ably/modular'
import type { Connect } from './feed'
import { parseNotice, type Topic } from './notice'

type Grant = { readonly token: string; readonly channel: string }
/** İzin alınamadı. `refused`: sunucu yanıt verdi ve vermedi, yeniden sormak sonucu değiştirmez. */
type Answer = { readonly grant: Grant } | { readonly refused: boolean }

/** İzin veya paket inmediyse yeniden deneme aralığı. O sırada temel mod çalışır. */
const RETRY_MS = 30_000

async function askGrant(topic: Topic): Promise<Answer> {
  try {
    const response = await fetch('/api/live', {
      method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify(topic), signal: AbortSignal.timeout(10_000),
    })
    const { grant } = await response.json() as { grant?: Grant | null }
    return response.ok && grant ? { grant } : { refused: response.status < 429 }
  } catch {
    return { refused: false }
  }
}

/** Ably bağlantısı. Paket yalnız sağlayıcı açıksa ve ekran abone olunca iner. İzin tek kanalı dinlemeye yeter, istemci yayın yapamaz. */
export const connectAbly = (topic: Topic): Connect => ({ up, down, notice }) => {
  let closed = false
  let client: BaseRealtime | undefined
  let retry: ReturnType<typeof setTimeout> | undefined

  async function start() {
    const again = () => { if (!closed) retry = setTimeout(start, RETRY_MS) }
    const first = await askGrant(topic)
    if (!('grant' in first)) return first.refused ? undefined : again()
    const ably = await import('ably/modular').catch(() => null)
    if (closed) return
    if (!ably) return again()

    let ready: Grant | null = first.grant
    client = new ably.BaseRealtime({
      plugins: { WebSocketTransport: ably.WebSocketTransport, FetchRequest: ably.FetchRequest },
      // Kayıtlar izin ve kanal adı taşıyabilir. Kopma zaten ekranda görünür.
      logLevel: 0,
      authCallback: async (_params, callback) => {
        const answer: Answer = ready ? { grant: ready } : await askGrant(topic)
        ready = null
        if ('grant' in answer) callback(null, answer.grant.token)
        else callback('Bildirim izni alınamadı', null)
      },
    })
    const channel = client.channels.get(first.grant.channel)
    let live = false
    const check = () => {
      const now = client?.connection.state === 'connected' && channel.state === 'attached'
      if (now === live) return
      live = now
      if (live) up()
      else down()
    }
    client.connection.on(check)
    channel.on(change => {
      // Bağlantı sürerken de arada mesaj kaybolmuş olabilir.
      if (live && change.current === 'attached' && !change.resumed) up()
      else check()
    })
    channel.subscribe(message => {
      const parsed = parseNotice(message.data)
      if (parsed) notice(parsed)
    }).catch(() => {
      // Abonelik kurulamadı, kanal durumu zaten `down` bildirir ve temel mod sürer.
    })
  }

  void start()
  return () => {
    closed = true
    clearTimeout(retry)
    client?.close()
  }
}

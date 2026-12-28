// Sağlayıcılı `next start` sürecine yüklenir. Ably'ye giden yayını dosyaya yazar, gerçek ağa istek çıkmaz.
import { appendFileSync, existsSync, mkdirSync } from 'node:fs'

const folder = new URL('../../.artifacts/e2e-ably/', import.meta.url)
mkdirSync(folder, { recursive: true })

const real = globalThis.fetch
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input)
  if (!url.hostname.endsWith('ably.net')) return real(input, init)
  const channel = /^\/channels\/([^/]+)\/messages$/.exec(url.pathname)?.[1]
  if (!channel) return new Response(null, { status: 404 })
  // Testin bozduğu kanalda sağlayıcı hata verir.
  if (existsSync(new URL(`${channel}.bozuk`, folder))) return new Response(null, { status: 503 })
  appendFileSync(new URL(channel, folder), String(init?.body) + '\n')
  return new Response('{}', { status: 201 })
}

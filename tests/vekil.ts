import { createServer, request, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'

/**
 * Uygulamanın önünde duran küçük vekil. Playwright'ın çevrimdışı düğmesi servis çalışanının isteklerini kesmez,
 * WebKit'te `page.route` da çalışan görevdeyken istekleri görmez. Bu yüzden bağlantı burada koparılır. Yeni sürüm yayını da yalnız `/sw.js` içindeki sürüm değiştirilerek canlandırılır.
 */
export async function openProxy(target: string) {
  const upstream = new URL(target)
  let online = true
  let release: string | null = null
  let muted: RegExp | null = null
  let lost = 0
  const requests: string[] = []
  const answer = (response: ServerResponse, status: number, body: string) => response.writeHead(status, { 'content-type': 'text/javascript', 'cache-control': 'no-cache' }).end(body)

  const server = createServer((incoming, outgoing) => {
    if (!online) return incoming.socket.destroy()
    requests.push(`${incoming.method} ${incoming.url}`)
    const headers = { ...incoming.headers, host: upstream.host, 'accept-encoding': 'identity' }
    // Sunucu yalnız kendi adresini güvenilir sayar. Vekilin adresi onun yerine geçer, yabancı köken değişmez.
    if (headers.origin === address) headers.origin = upstream.origin
    if (headers.referer) headers.referer = headers.referer.replace(address, upstream.origin)
    const outbound = request({ hostname: upstream.hostname, port: upstream.port, path: incoming.url, method: incoming.method, headers }, reply => {
      if (muted?.test(incoming.url!)) {
        lost++
        reply.resume()
        return incoming.socket.destroy()
      }
      if (incoming.url !== '/sw.js' || !release) {
        outgoing.writeHead(reply.statusCode!, reply.headers)
        return reply.pipe(outgoing)
      }
      const parts: Buffer[] = []
      reply.on('data', part => parts.push(part as Buffer))
      reply.on('end', () => answer(outgoing, 200, Buffer.concat(parts).toString().replace(/version = "[^"]+"/, `version = "${release}"`)))
    })
    outbound.on('error', () => outgoing.destroy())
    outgoing.on('error', () => outbound.destroy())
    incoming.pipe(outbound)
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = `http://localhost:${(server.address() as AddressInfo).port}`
  return {
    address,
    requests,
    /** Sunucuya ulaşılamaz. Açık bağlantılar da kopar. */
    cut() {
      online = false
      server.closeAllConnections()
    },
    restore() { online = true },
    /** Adresi uyan istekler sunucuda işlenir ama yanıtları sayfaya ulaşmaz. null hepsini açar. */
    mute(paths: RegExp | null) { muted = paths },
    lost: () => lost,
    /** Yayındaki servis çalışanının sürümü. null derlemenin kendi sürümüdür. */
    publish(next: string | null) { release = next },
    close: () => new Promise(resolve => {
      server.close(resolve)
      server.closeAllConnections()
    }),
  }
}
export type Proxy = Awaited<ReturnType<typeof openProxy>>

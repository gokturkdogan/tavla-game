// Servis çalışanı. `version`, `offlinePath` ve `files` değerlerini src/app/sw.js/route.ts başa ekler.
// Yalnız herkese açık dosyaları saklar. Sayfa, RSC, API ve oyuncu verisi hiçbir zaman önbelleğe girmez, POST tekrarlanmaz.
/* global version, offlinePath, files */

const prefix = 'sedef-'
const cacheName = prefix + version
const font = /^\/_next\/static\/media\/[^/]+\.woff2$/

self.addEventListener('install', event => {
  // Bekleyen eski sürüm kendiliğinden bırakılmaz, geçişi sayfa ister.
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(files.map(file => new Request(file, { cache: 'reload', credentials: 'omit' })))))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names =>
    Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName).map(name => caches.delete(name)))))
})

self.addEventListener('message', event => {
  const { type, version: page } = event.data ?? {}
  // Sayfa zaten bu sürümden açıldıysa yenilenecek bir şey yoktur, çalışan sessizce değişir.
  if (type === 'etkinles' || (type === 'surum' && page === version)) event.waitUntil(self.skipWaiting())
  else if (type === 'surum') event.ports[0]?.postMessage('yeni')
})

self.addEventListener('fetch', event => {
  const { request } = event
  const { origin, pathname } = new URL(request.url)
  if (request.method !== 'GET' || origin !== self.location.origin) return
  if (request.mode === 'navigate') event.respondWith(fetch(request).catch(offlinePage))
  else if (font.test(pathname) || (files.includes(pathname) && pathname !== offlinePath)) event.respondWith(publicFile(event, pathname))
})

async function offlinePage() {
  return await (await caches.open(cacheName)).match(offlinePath) ?? Response.error()
}

/** Önce önbellek. Depo kapalı veya doluysa ağdan gelen yanıt olduğu gibi kullanılır. */
async function publicFile(event, pathname) {
  const cache = await caches.open(cacheName).catch(() => null)
  const known = await cache?.match(pathname)
  if (known) return known
  const response = await fetch(event.request)
  if (cache && response.ok) event.waitUntil(cache.put(pathname, response.clone()).catch(() => {}))
  return response
}

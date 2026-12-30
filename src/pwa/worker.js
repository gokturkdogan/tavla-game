// Servis çalışanı. `version`, `offlinePath`, `files` ve `title` değerlerini src/app/sw.js/route.ts başa ekler.
// Yalnız herkese açık dosyaları saklar. Sayfa, RSC, API ve oyuncu verisi hiçbir zaman önbelleğe girmez, POST tekrarlanmaz.
/* global version, offlinePath, files, title */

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

self.addEventListener('push', event => event.waitUntil(showNotice(event.data)))

self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(openPage(event.notification.data?.path))
})

/** Safari gösterilmeyen bildirimi izin ihlali sayar, bu yüzden içerik okunamasa da bir bildirim çıkar. */
async function showNotice(data) {
  let message = null
  try {
    message = data?.json()
  } catch {
    // Başlık tek başına gösterilir.
  }
  const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  await self.registration.showNotification(title, {
    body: message?.text ?? '',
    lang: message?.locale ?? '',
    icon: '/icons/icon-192.png',
    badge: '/icons/rozet-96.png',
    // Oyun ekrandayken haber orada da yazar, telefon ayrıca ses çıkarmaz.
    silent: pages.some(({ visibilityState }) => visibilityState === 'visible'),
    data: { path: message?.path },
  })
}

/** Açık oyun öne gelir ve sayfaya geçer. Süren maç bölünmez, oyuncu masasına döner. */
async function openPage(path) {
  const target = new URL(path ?? '/', self.location.origin)
  if (target.origin !== self.location.origin) return
  const pages = await self.clients.matchAll({ type: 'window' })
  const page = pages.find(({ visibilityState }) => visibilityState === 'visible') ?? pages[0]
  if (!page) {
    await self.clients.openWindow(target.href)
    return
  }
  await page.focus()
  if (!new URL(page.url).pathname.startsWith('/mac/')) await page.navigate(target.href)
}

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

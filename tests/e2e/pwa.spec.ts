import { expect, test as base, type Page } from '@playwright/test'
import { cacheContents, expectOnlyPublicFiles, workerReady } from '../onbellek'
import { openProxy, type Proxy } from '../vekil'
import { expectReachable, phoneSizes } from './yardimci'

const test = base.extend<{ vekil: Proxy }>({
  vekil: async ({ baseURL }, provide) => {
    const vekil = await openProxy(baseURL!)
    await provide(vekil)
    await vekil.close()
  },
})

const offline = { tr: 'Bağlantı yok', ru: 'Нет соединения' }
const heading = (page: Page) => page.locator('h1:visible')
const checkForUpdate = (page: Page) => page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update() })
const notice = (page: Page) => page.getByRole('status').filter({ hasText: 'Yeni sürüm hazır' })

test.describe('bildirim ve simgeler', () => {
  test('manifest kararlı kimlik, iki yön ve gerçek boyutlu simgeler taşır', async ({ request }) => {
    const response = await request.get('/manifest.webmanifest')
    expect(response.headers()['content-type']).toContain('application/manifest+json')
    const manifest = await response.json() as Record<string, unknown> & { icons: { src: string; sizes: string; type: string; purpose: string }[] }
    expect(manifest).toMatchObject({ id: '/', start_url: '/', scope: '/', display: 'standalone', name: 'Tavla', short_name: 'Tavla', theme_color: '#102E30', background_color: '#102E30' })
    expect(manifest).not.toHaveProperty('orientation')
    expect(manifest.icons.map(({ sizes, purpose }) => `${sizes} ${purpose}`).sort()).toEqual(['192x192 any', '192x192 maskable', '512x512 any', '512x512 maskable'])
    for (const { src, sizes, type } of manifest.icons) {
      const icon = await request.get(src)
      const png = await icon.body()
      expect(icon.headers()['content-type'], src).toBe(type)
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, src).toBe(sizes)
    }
  })

  test('Safari için saydam olmayan simge, kenara uzanan ve yakınlaştırılabilen sayfa', async ({ page }) => {
    await page.goto('/')
    const icon = page.locator('link[rel=apple-touch-icon]')
    await expect(icon).toHaveAttribute('sizes', '180x180')
    const { size, clearest } = await page.evaluate(async src => {
      const image = await createImageBitmap(await (await fetch(src)).blob())
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!
      context.drawImage(image, 0, 0)
      const { data } = context.getImageData(0, 0, image.width, image.height)
      return { size: [image.width, image.height], clearest: data.filter((_, i) => i % 4 === 3).reduce((least, alpha) => Math.min(least, alpha), 255) }
    }, (await icon.getAttribute('href'))!)
    expect(size).toEqual([180, 180])
    // iOS saydam yeri siyah doldurur.
    expect(clearest).toBe(255)
    await expect(page.locator('meta[name=apple-mobile-web-app-capable]')).toHaveAttribute('content', 'yes')
    await expect(page.locator('meta[name=apple-mobile-web-app-title]')).toHaveAttribute('content', 'Tavla')
    const viewport = await page.locator('meta[name=viewport]').getAttribute('content')
    expect(viewport).toContain('viewport-fit=cover')
    expect(viewport).not.toMatch(/user-scalable|maximum-scale/)
  })

  test('Chrome manifesti hatasız okur ve kurulabilir sayar', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP yalnız Chromium\'da var')
    await page.goto('/')
    await workerReady(page)
    const cdp = await page.context().newCDPSession(page)
    expect((await cdp.send('Page.getAppManifest')).errors).toEqual([])
    const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
    // Test penceresi gizli moddadır, Chrome orada kurulum sunmaz. Başka engel olmamalı.
    expect(installabilityErrors.map(({ errorId }) => errorId).filter(id => id !== 'in-incognito')).toEqual([])
  })
})

test.describe('servis çalışanı', () => {
  test.use({ locale: 'tr-TR' })

  test('yalnız izin verilen genel dosyaları saklar', async ({ page, vekil }) => {
    await page.goto(vekil.address)
    await workerReady(page)
    await page.reload()
    expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
    // Yönetilen sayfada HTML, RSC, API ve betik istekleri de olur, hiçbiri saklanmaz.
    await page.evaluate(async () => {
      await Promise.all([fetch('/api/lobby'), fetch('/', { headers: { rsc: '1' } }), fetch('/?davet=ABCDEFGH'), fetch('/api/oturum', { method: 'DELETE' })])
    })
    await expect.poll(async () => Object.values(await cacheContents(page))[0]!.filter(file => file.endsWith('.woff2')).length).toBeGreaterThan(0)
    await expectOnlyPublicFiles(page)
  })

  test('ağ yokken bağımsız ekran açılır, ağ dönünce gerçek sayfa ağdan gelir', async ({ page, vekil }) => {
    await page.goto(vekil.address)
    const online = await page.locator('h1').innerText()
    await workerReady(page)
    vekil.cut()
    // Özel bir adres de açılsa aynı genel ekran gelir, adres değişmez.
    await page.goto(`${vekil.address}/mac/7d0f0c0e-0000-4000-8000-000000000000`)
    await expect(heading(page)).toHaveText(offline.tr)
    await expect(page).toHaveURL(/\/mac\//)
    await page.goto(vekil.address)
    await expect(heading(page)).toHaveText(offline.tr)
    await expect(page).toHaveTitle('Tavla')
    expect(await page.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1280)
    expect(await page.evaluate(() => [...document.fonts].filter(({ status }) => status === 'loaded').length)).toBeGreaterThan(0)

    await page.getByRole('button', { name: 'Tekrar dene' }).click()
    await expect(heading(page)).toHaveText(offline.tr)

    vekil.requests.length = 0
    vekil.restore()
    await page.evaluate(() => { window.dispatchEvent(new Event('online')) })
    await expect(heading(page)).toHaveText(online)
    expect(vekil.requests).toContain('GET /')
  })

  test('çevrimdışı ekran seçili dilde açılır, 320 pikselde ve yatayda sığar', async ({ page, vekil }) => {
    await page.goto(vekil.address)
    await workerReady(page)
    await page.context().addCookies([{ name: 'sedef-dil', value: 'ru', url: vekil.address }])
    vekil.cut()
    await page.goto(vekil.address)
    for (const size of [{ width: 320, height: 568 }, { width: 568, height: 320 }, { width: 932, height: 430 }]) {
      await page.setViewportSize(size)
      await expect(heading(page)).toHaveText(offline.ru)
      await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight)).toBe(true)
      await expect(page.getByRole('button', { name: 'Повторить' })).toBeInViewport({ ratio: 1 })
    }
  })

  test('yeni sürüm kendiliğinden geçmez, oyuncu yenileyince geçer ve eskisi silinir', async ({ page, vekil }) => {
    await page.goto(vekil.address)
    await workerReady(page)
    await page.reload()
    const [old] = Object.keys(await cacheContents(page))
    await page.evaluate(() => { (window as { ayni?: true }).ayni = true })
    vekil.publish('sonraki')
    await checkForUpdate(page)
    await expect(notice(page)).toBeVisible()
    for (const size of phoneSizes) {
      await expectReachable(page, size)
      await page.evaluate(() => scrollTo(0, 0))
      const [strip, text] = [(await page.locator('aside').boundingBox())!, (await notice(page).boundingBox())!]
      const title = (await page.locator('h1').boundingBox())!
      expect(strip.x >= 0 && strip.x + strip.width <= size.width && strip.y + strip.height <= title.y && text.height < 30, `${size.width}×${size.height}`).toBe(true)
    }
    // Eski çalışan görevdedir, sayfa yenilenmemiştir.
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.waiting !== null && (window as { ayni?: true }).ayni)).toBe(true)
    expect(Object.keys(await cacheContents(page)).sort()).toEqual([old, 'sedef-sonraki'].sort())

    const reloaded = page.waitForEvent('load')
    await page.getByRole('button', { name: 'Yenile' }).click()
    await reloaded
    await expect.poll(async () => Object.keys(await cacheContents(page))).toEqual(['sedef-sonraki'])
    await expect(notice(page)).toHaveCount(0)
    await expectOnlyPublicFiles(page)
  })

  test('zaten yeni sürümden açılan sayfada çalışan sessizce değişir', async ({ page, vekil }) => {
    vekil.publish('onceki')
    await page.goto(vekil.address)
    await workerReady(page)
    expect(Object.keys(await cacheContents(page))).toEqual(['sedef-onceki'])
    vekil.publish(null)
    await page.reload()
    await expect.poll(async () => Object.keys(await cacheContents(page)).join()).toMatch(/^sedef-(?!onceki)\w+$/)
    await expect(notice(page)).toHaveCount(0)
  })
})

test.describe('telefon bildirimi', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Çalışana ileti yalnız CDP ile verilir')
  test.use({ locale: 'tr-TR' })

  test('gelen ileti bildirim olarak çıkar, içeriği okunamasa da başlıkla gösterilir', async ({ page, context }) => {
    const cdp = await context.newCDPSession(page)
    const registered = new Promise<string>(resolve => cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      if (registrations[0]) resolve(registrations[0].registrationId)
    }))
    await cdp.send('ServiceWorker.enable')
    await page.goto('/')
    await workerReady(page)
    const [registrationId, origin, worker] = [await registered, new URL(page.url()).origin, context.serviceWorkers()[0]!]
    // Penceresiz tarayıcı bildirim iznini hep reddeder. Bildirim gösterilmek yerine yazılır.
    await worker.evaluate(() => {
      const scope = self as unknown as { registration: { showNotification: unknown }; shown: unknown[] }
      scope.shown = []
      scope.registration.showNotification = async (title: string, options: object) => { scope.shown.push({ title, ...options }) }
    })
    const deliver = async (data: string) => {
      await cdp.send('ServiceWorker.deliverPushMessage', { origin, registrationId, data })
      const take = () => worker.evaluate(() => (self as unknown as { shown: unknown[] }).shown.splice(0))
      let shown: unknown[] = []
      await expect.poll(async () => (shown = await take()).length).toBe(1)
      return shown[0]
    }
    const images = { icon: '/icons/icon-192.png', badge: '/icons/rozet-96.png' }
    expect(await deliver(JSON.stringify({ text: 'Вера sana arkadaşlık isteği gönderdi.', path: '/profil?bolum=arkadaslar', locale: 'tr' })))
      .toEqual({ title: 'Tavla', body: 'Вера sana arkadaşlık isteği gönderdi.', lang: 'tr', silent: true, data: { path: '/profil?bolum=arkadaslar' }, ...images })
    expect(await deliver('bozuk')).toMatchObject({ title: 'Tavla', body: '', ...images })
    for (const image of Object.values(images)) expect((await page.request.get(image)).headers()['content-type']).toBe('image/png')
    // Bildirim önbelleğe hiçbir şey koymaz.
    await expectOnlyPublicFiles(page)
  })

  test('dokununca açık oyun öne gelip bölüme geçer, süren maç bölünmez, kapalı oyun açılır', async ({ page, context }) => {
    await page.goto('/')
    await workerReady(page)
    const worker = context.serviceWorkers()[0]!
    const tap = (open: string | null, path: string) => worker.evaluate(async ([open, path]) => {
      const scope = self as unknown as { clients: Record<string, unknown>; registration: ServiceWorkerRegistration; dispatchEvent: (event: Event) => void }
      const steps: string[] = []
      const local = (address: unknown) => String(address).replace(location.origin, '')
      scope.clients.matchAll = async () => (open === null ? [] : [{
        url: location.origin + open, visibilityState: 'hidden',
        focus: async () => { steps.push('öne') }, navigate: async (address: unknown) => { steps.push(local(address)) },
      }])
      scope.clients.openWindow = async (address: unknown) => { steps.push('aç ' + local(address)) }
      const Click = (globalThis as unknown as { ExtendableEvent: new (type: string) => Event }).ExtendableEvent
      scope.dispatchEvent(Object.assign(new Click('notificationclick'), { notification: { data: { path }, close: () => { steps.push('kapat') } } }))
      await new Promise(resolve => setTimeout(resolve, 100))
      return steps
    }, [open, path] as const)
    const path = '/profil?bolum=arkadaslar'
    expect(await tap('/', path)).toEqual(['kapat', 'öne', path])
    expect(await tap('/mac/abc', path)).toEqual(['kapat', 'öne'])
    expect(await tap(null, path)).toEqual(['kapat', 'aç ' + path])
    expect(await tap(null, 'https://kotu.test/')).toEqual(['kapat'])
  })
})

test('klavye ekranın yarısını kaplasa da giriş alanı ve düğmesi erişilir kalır', async ({ page }) => {
  await page.goto('/')
  await page.locator('input[type=email]').focus()
  for (const size of [{ width: 320, height: 280 }, { width: 390, height: 420 }, { width: 844, height: 200 }]) await expectReachable(page, size)
  await expect(page.locator('input[type=email]')).toBeFocused()
})

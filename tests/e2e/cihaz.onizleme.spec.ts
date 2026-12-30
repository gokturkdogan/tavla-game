import { devices, expect, test, type Page } from '@playwright/test'
import { expectFits, phoneSizes } from './yardimci'

const key = 'BHnRYyXLfQPTmUfWnyAvZa7r_ZmYWmLPYzPSaLzMtuSLbWkkKwpYvBnUGzWwXwT6mVnsm9Yi4dWh9gTFUUNvUbc'
const lobby = `/onizleme/lobi?cihaz=${key}`
const friends = `/onizleme/profil?bolum=arkadaslar&cihaz=${key}`
const offer = (page: Page) => page.getByRole('button', { name: 'Bildirimleri aç' })
const toggle = (page: Page) => page.getByRole('switch', { name: 'Oyun kapalıyken bildirim' })
const html = (page: Page) => page.locator('html')

type Phone = { permission?: NotificationPermission; answer?: NotificationPermission; subscribed?: boolean; saves?: boolean }

/** Bildirim izni ve aboneliği sayfada taklit edilen telefon. Gerçeği `pwa.spec.ts` üretim derlemesinde sınar. Dönen liste sunucuya giden isteklerdir. */
async function withPhone(page: Page, { permission = 'default', answer = 'granted', subscribed = false, saves = true }: Phone = {}) {
  const sent: string[] = []
  await page.route('**/api/cihaz', async route => {
    sent.push(route.request().method())
    await route.fulfill(saves ? { json: { tamam: true } } : { status: 500, json: { hata: 'beklenmeyen' } })
  })
  await page.addInitScript(({ permission, answer, subscribed }) => {
    const mark = (name: string, value: string) => { document.documentElement.dataset[name] = value }
    const create = () => ({
      endpoint: 'https://fcm.googleapis.com/fcm/send/onizleme',
      options: { applicationServerKey: null },
      toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/onizleme', keys: { p256dh: 'nokta', auth: 'gizli' } }),
      unsubscribe: async () => { subscription = null; mark('abone', 'yok'); return true },
    })
    let subscription = subscribed ? create() : null
    const registration = {
      pushManager: {
        getSubscription: async () => subscription,
        subscribe: async (options: PushSubscriptionOptionsInit) => { mark('abone', String(options.applicationServerKey)); return (subscription = create()) },
      },
      getNotifications: async () => [{ close: () => mark('bekleyen', 'kapandi') }],
    }
    Object.defineProperty(navigator.serviceWorker, 'ready', { value: Promise.resolve(registration) })
    Object.defineProperty(navigator.serviceWorker, 'getRegistration', { value: async () => registration })
    const fake = { permission, requestPermission: async () => { mark('soruldu', 'evet'); return (fake.permission = answer) } }
    Object.defineProperty(window, 'Notification', { value: fake })
  }, { permission, answer, subscribed })
  return sent
}

test.describe('telefon bildirimi', () => {
  test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 } })

  test('lobideki öneri izni yalnız dokununca sorar, açılınca kaybolur', async ({ page }) => {
    const sent = await withPhone(page)
    await page.goto(lobby)
    await expect(offer(page)).toBeVisible()
    await expect(html(page)).not.toHaveAttribute('data-soruldu')
    await offer(page).click()
    await expect(page.getByText('Bildirimler açıldı. Oyun kapalıyken de haber alırsın.')).toBeVisible()
    await expect(offer(page)).toHaveCount(0)
    await expect(html(page)).toHaveAttribute('data-abone', key)
    expect(sent).toEqual(['PUT'])
  })

  test('izin vermeyen oyuncuya yolu söylenir, pencereyi kapatana bir şey denmez', async ({ page, context }) => {
    await withPhone(page, { answer: 'denied' })
    await page.goto(lobby)
    await offer(page).click()
    await expect(page.getByText(/^Bildirimler engellenmiş\./)).toBeVisible()
    await expect(offer(page)).toHaveCount(0)

    const other = await context.newPage()
    const sent = await withPhone(other, { answer: 'default' })
    await other.goto(lobby)
    await offer(other).click()
    await expect(html(other)).toHaveAttribute('data-soruldu', 'evet')
    await expect(offer(other)).toBeEnabled()
    // Kapalı bildirim panelinin gizli başlığı sayılmaz.
    await expect(other.getByText(/^Bildirim/).filter({ visible: true })).toHaveCount(1)
    expect(sent).toEqual([])
  })

  test('sunucu kaydedemezse bildirim açılmış gösterilmez', async ({ page }) => {
    await withPhone(page, { saves: false })
    await page.goto(lobby)
    await offer(page).click()
    await expect(page.getByText(/^Bildirim ayarı değiştirilemedi\./)).toBeVisible()
    await expect(offer(page)).toBeEnabled()
    await expect(html(page)).toHaveAttribute('data-abone', 'yok')
  })

  test('açık cihaz yeni oturumda bir kez hatırlatılır, arkadaşlar bölümünden kapatılıp açılır', async ({ page }) => {
    const sent = await withPhone(page, { permission: 'granted', subscribed: true })
    await page.goto(friends)
    await expect(toggle(page)).toBeChecked()
    // Haberi gören oyuncunun telefonunda eski bildirim beklemez.
    await expect(html(page)).toHaveAttribute('data-bekleyen', 'kapandi')
    // Geliştirme kipi ilk açılışta etkiyi iki kez çalıştırabilir, bakılan yenilemede yeni istek çıkmamasıdır.
    expect(new Set(sent)).toEqual(new Set(['PUT']))
    sent.length = 0
    await page.reload()
    await expect(toggle(page)).toBeChecked()
    expect(sent).toEqual([])
    await toggle(page).click()
    await expect(page.getByText('Bildirimler kapatıldı.')).toBeVisible()
    await expect(toggle(page)).not.toBeChecked()
    await expect(html(page)).toHaveAttribute('data-abone', 'yok')
    await toggle(page).click()
    await expect(toggle(page)).toBeChecked()
    expect(sent).toEqual(['DELETE', 'PUT'])
  })

  test('anahtarı olmayan sunucuda ve desteklemeyen tarayıcıda hiçbir şey görünmez', async ({ page, context }) => {
    await withPhone(page)
    await page.goto('/onizleme/lobi')
    await expect(page.getByRole('button', { name: 'Hemen oyna' })).toBeVisible()
    await expect(offer(page)).toHaveCount(0)

    const old = await context.newPage()
    await old.addInitScript(() => { delete (window as { PushManager?: unknown }).PushManager })
    for (const [address, ready] of [[lobby, 'Hemen oyna'], [friends, 'İstek gönder']] as const) {
      await old.goto(address)
      await expect(old.getByRole('button', { name: ready })).toBeVisible()
      await expect(offer(old).or(toggle(old))).toHaveCount(0)
    }
  })
})

for (const { locale, offerName, installName, switchName, blocked } of [
  { locale: 'tr-TR', offerName: 'Bildirimleri aç', installName: 'Uygulamayı yükle', switchName: 'Oyun kapalıyken bildirim', blocked: /^Bildirimler engellenmiş/ },
  { locale: 'ru-RU', offerName: 'Включить уведомления', installName: 'Установить', switchName: 'Уведомления, когда игра закрыта', blocked: /^Уведомления запрещены/ },
]) {
  test.describe(`yerleşim · ${locale}`, () => {
    test.use({ locale })

    test('öneri ve ayar her telefonda sığar', async ({ page }) => {
      await withPhone(page, { answer: 'denied' })
      // En dolu lobi: bekleyen istek, tarayıcının kurulum teklifi ve bildirim önerisi aynı anda.
      await page.goto(`${lobby}&istek=1`)
      await expect(page.getByRole('button', { name: offerName })).toBeVisible()
      await page.evaluate(() => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => {} })))
      await expect(page.getByRole('button', { name: installName })).toBeVisible()
      for (const size of phoneSizes) await expectFits(page, size)
      await page.getByRole('button', { name: offerName }).click()
      await expect(page.getByText(blocked)).toBeVisible()
      for (const size of phoneSizes) await expectFits(page, size)

      await page.goto(friends)
      const row = page.locator('label').filter({ hasText: switchName })
      for (const size of phoneSizes) {
        await page.setViewportSize(size)
        await row.scrollIntoViewIfNeeded()
        expect((await row.boundingBox())!.height, `${size.width}`).toBeGreaterThanOrEqual(44)
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${size.width}`).toBeLessThanOrEqual(0)
      }
    })
  })
}

for (const { locale, text, install } of [
  { locale: 'tr-TR', text: /^iPhone’da oyun kapalıyken bildirim almak için/, install: 'Ana ekrana ekle' },
  { locale: 'ru-RU', text: /^Чтобы получать уведомления на iPhone/, install: 'На главный экран' },
]) {
  test.describe(`iPhone · ${locale}`, () => {
    test.use({ locale, userAgent: devices['iPhone 15'].userAgent, viewport: { width: 390, height: 844 } })

    test('Safari sekmesinde ana ekrana eklemenin yolu anlatılır', async ({ page }) => {
      await page.addInitScript(() => { delete (window as { PushManager?: unknown }).PushManager })
      await page.goto(friends)
      await expect(page.getByText(text)).toBeVisible()
      await page.getByRole('button', { name: install }).click()
      await expect(page.getByRole('dialog', { name: install })).toBeVisible()
    })
  })
}

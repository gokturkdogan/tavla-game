import { expect, test, type Page } from '@playwright/test'
import { chooseLanguage, phoneSizes, settingsButton, settingsPanel } from './yardimci'

test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 } })

const profileForm = (page: Page) => settingsPanel(page).getByRole('textbox', { name: /^(Takma ad|Псевдоним)$/ })
const close = (page: Page) => settingsPanel(page).getByRole('button', { name: /^(Kapat|Закрыть)$/ })
/** Paneli açar, kaymanın bitmesini bekler. */
async function openSettings(page: Page) {
  await settingsButton(page).click()
  // Avatar çerçevelerinin süresiz dönüşü beklenmez.
  await settingsPanel(page).evaluate(box => Promise.all(box.getAnimations().map(motion => motion.finished)))
}

test('üst çubukta tek ayar düğmesi vardır, dil ve ses düğmeleri panele taşındı', async ({ page }) => {
  for (const path of ['giris', 'lobi', 'lobi?ekran=arama', 'lobi?ekran=oda', 'lobi?ekran=arkadas', 'lobi?ekran=davet', 'profil', 'profil?ekran=kur']) {
    await page.goto(`/onizleme/${path}`)
    const bar = page.getByRole('banner')
    await expect(bar.getByRole('button', { name: 'Ayarlar', exact: true }), path).toHaveCount(1)
    await expect(bar.getByRole('button', { name: /Ses|Türkçe|Русский/ }), path).toHaveCount(0)
  }
})

test('dil düğmelerinin zemini bayraktır, dil panel açıkken değişir', async ({ page }) => {
  await page.goto('/onizleme/lobi')
  await openSettings(page)
  const panel = settingsPanel(page)
  for (const name of ['Türkçe', 'Русский']) {
    // Bayrak kenarlığın içini boydan boya doldurur.
    const gap = await panel.getByRole('button', { name }).evaluate(button => {
      const flag = button.querySelector('svg')!.getBoundingClientRect()
      return Math.max(Math.abs(flag.width - button.clientWidth), Math.abs(flag.height - button.clientHeight))
    })
    expect(gap, name).toBeLessThanOrEqual(1)
  }
  await expect(panel.getByRole('button', { name: 'Türkçe' })).toHaveAttribute('aria-pressed', 'true')
  await panel.getByRole('button', { name: 'Русский' }).click()
  await expect(panel).toHaveAccessibleName('Настройки')
  await expect(panel.getByRole('button', { name: 'Русский' })).toHaveAttribute('aria-pressed', 'true')
  await expect(panel.getByRole('button', { name: 'Türkçe' })).toHaveAttribute('aria-pressed', 'false')
  await expect(panel.getByRole('heading', { name: 'Звук' })).toBeVisible()
})

test('kapatma düğmesi, Escape ve boş zemin paneli kapatır, odak ayar düğmesine döner', async ({ page }) => {
  await page.goto('/onizleme/lobi')
  for (const leave of [() => close(page).click(), () => page.keyboard.press('Escape'), () => page.mouse.click(10, 400)]) {
    await openSettings(page)
    await expect(close(page)).toBeFocused()
    await leave()
    await expect(settingsPanel(page)).toBeHidden()
    await expect(settingsButton(page)).toBeFocused()
  }
})

test('panelde başlayıp dışarıda biten sürükleme paneli kapatmaz', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 })
  await page.goto('/onizleme/lobi')
  await openSettings(page)
  await profileForm(page).fill('Yarım Ad')
  const box = (await profileForm(page).boundingBox())!
  // Fareyle yazıyı seçerken imleç panelin dışına taşar.
  await page.mouse.move(box.x + 80, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(100, box.y, { steps: 5 })
  await page.mouse.up()
  // Kapanma kaymayla sürer, hemen bakmak yetmez.
  await page.waitForTimeout(500)
  await expect(profileForm(page)).toHaveValue('Yarım Ad')
  await page.mouse.click(100, 400)
  await expect(settingsPanel(page)).toBeHidden()
})

test('profil bölümü yalnız üyenin lobi ve profil ekranında bulunur', async ({ page }) => {
  for (const [path, own] of [['giris', false], ['lobi?ekran=arama', false], ['profil?ekran=kur', false], ['lobi', true], ['profil', true]] as const) {
    await page.goto(`/onizleme/${path}`)
    await openSettings(page)
    await expect(settingsPanel(page).getByRole('switch', { name: 'Sesler açık' }), path).toBeVisible()
    await expect(profileForm(page), path).toHaveCount(own ? 1 : 0)
    await expect(settingsPanel(page).getByRole('button', { name: 'Çıkış yap' }), path).toHaveCount(own ? 1 : 0)
  }
})

test('ad ve avatar panelden kaydedilir, hata panelde kalır', async ({ page }) => {
  await page.goto('/onizleme/profil')
  await openSettings(page)
  const panel = settingsPanel(page)
  // Alınan özel avatar listededir, alınmayan değildir.
  await expect(panel.getByRole('radio', { name: 'Süzülen hayalet' })).toHaveCount(1)
  await expect(panel.getByRole('radio', { name: 'Antenli robot' })).toHaveCount(0)

  await profileForm(page).fill('Alınmış')
  await panel.getByRole('button', { name: 'Kaydet' }).click()
  await expect(panel.getByText('Bu ad veya çok benzeri alınmış.')).toBeVisible()
  await expect(profileForm(page)).toBeFocused()

  await profileForm(page).fill('Yeni Şule')
  await panel.getByRole('radio', { name: 'Kasketli usta' }).check()
  await panel.getByRole('button', { name: 'Kaydet' }).click()
  await expect(panel).toBeHidden()
  await expect(page.getByRole('main').getByText('Yeni Şule').first()).toBeVisible()
  await expect(page.getByRole('main').locator('img[src="/avatars/usta.svg"]').first()).toBeVisible()

  // Panel yeniden açılınca yarım kalan değil, kayıtlı ad görünür.
  await openSettings(page)
  await expect(profileForm(page)).toHaveValue('Yeni Şule')
  await panel.getByRole('button', { name: 'Çıkış yap' }).click()
  await expect(panel.getByText('Bağlantı kurulamadı.')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Çıkış yap' })).toBeEnabled()
})

test('dil değişince yazılan ad ve seçilen avatar silinmez', async ({ page }) => {
  await page.goto('/onizleme/lobi')
  await openSettings(page)
  await profileForm(page).fill('Yarım Ad')
  await settingsPanel(page).getByRole('radio', { name: 'Atkılı tilki' }).check()
  await settingsPanel(page).getByRole('button', { name: 'Русский' }).click()
  await expect(profileForm(page)).toHaveValue('Yarım Ad')
  await expect(settingsPanel(page).locator('input[value=tilki]')).toBeChecked()
})

for (const locale of ['tr-TR', 'ru-RU']) {
  test.describe(locale, () => {
    test.use({ locale })

    test('ayar paneli her telefonda sığar, son düğmeye kaydırarak ulaşılır', async ({ page }) => {
      for (const viewport of phoneSizes) {
        await page.setViewportSize(viewport)
        for (const path of ['giris', 'lobi', 'profil']) {
          const label = `${path} ${viewport.width}`
          await page.goto(`/onizleme/${path}`)
          await openSettings(page)
          const panel = settingsPanel(page)
          const box = await panel.evaluate(item => ({
            left: item.getBoundingClientRect().left,
            right: innerWidth - item.getBoundingClientRect().right,
            sideways: Math.max(...[item, ...item.querySelectorAll('div, section, form, fieldset, button, p, label')].map(part => (part.clientWidth ? part.scrollWidth - part.clientWidth : 0))),
          }))
          expect(box.left, label).toBeGreaterThanOrEqual(40)
          expect(box.right, label).toBe(0)
          expect(box.sideways, label).toBeLessThanOrEqual(1)
          await expect(close(page), label).toBeInViewport({ ratio: 1 })
          // Gizli radyo ve anahtarın dokunma alanı etiketidir.
          const small = await panel.locator('button, label:has(input), input[type=text]').evaluateAll(targets => targets.flatMap(target => {
            const { width, height } = target.getBoundingClientRect()
            return Math.min(width, height) >= 44 ? [] : [`${target.textContent} ${width}×${height}`]
          }))
          expect(small, label).toEqual([])
          const last = panel.locator('button, input').last()
          await last.scrollIntoViewIfNeeded()
          await expect(last, label).toBeInViewport({ ratio: 0.99 })
        }
      }
    })
  })
}

test('uzun altın sayısı zilin üstüne taşmaz', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/onizleme/lobi?istek=12')
  for (const name of ['Türkçe', 'Русский'] as const) {
    await chooseLanguage(page, name)
    const overlap = await page.getByRole('banner').evaluate(header => {
      const bell = header.querySelector('button[aria-label^="Bildirimler"], button[aria-label^="Уведомления"]')!.getBoundingClientRect()
      const profile = [...header.querySelectorAll('button')].filter(button => button.offsetParent && !button.ariaLabel).at(-1)!
      return Math.min(...[profile, ...profile.querySelectorAll('span[aria-hidden] *')].map(part => part.getBoundingClientRect()).filter(({ width }) => width > 0).map(({ left }) => left)) - bell.right
    })
    expect(overlap, name).toBeGreaterThanOrEqual(0)
  }
})

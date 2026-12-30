import { expect, test, type Page } from '@playwright/test'
import { expectFits, phoneSizes, screenSizes } from './yardimci'

test.use({ locale: 'tr-TR', viewport: { width: 390, height: 844 } })

const bell = (page: Page) => page.getByRole('banner').getByRole('button', { name: /^(Bildirimler|Уведомления)/ })
const panel = (page: Page) => page.getByRole('dialog', { name: /^(Bildirimler|Уведомления)$/ })
const note = (page: Page) => panel(page).getByRole('status')
/** Kayma bitince panelin sol ve sağ kenarı. */
const edges = async (page: Page) => {
  // Çerçevelerin süresiz dönüşü beklenmez.
  await panel(page).evaluate(box => Promise.all(box.getAnimations().map(motion => motion.finished)))
  return panel(page).evaluate(box => [box.getBoundingClientRect().left, innerWidth - box.getBoundingClientRect().right])
}

test('zil sayıyı simgenin içinde gösterir, bildirim yoksa sayı da yoktur', async ({ page }) => {
  for (const [query, name, drawn] of [['', 'Bildirimler', null], ['?istek=2&kabul=2', 'Bildirimler, 3 yeni', '3'], ['?istek=12', 'Bildirimler, 12 yeni', '9+']] as const) {
    await page.goto(`/onizleme/lobi${query}`)
    await expect(bell(page)).toHaveAccessibleName(name)
    if (drawn === null) await expect(bell(page).locator('svg text')).toHaveCount(0)
    else await expect(bell(page).locator('svg text')).toHaveText(drawn)
  }
  await expect(page.getByRole('banner').getByRole('status')).toHaveText('Вера Щеглова-Жук sana arkadaşlık isteği gönderdi.')
})

test('panel sağdan kayarak açılır ve kayarak kapanır', async ({ page }) => {
  await page.goto('/onizleme/lobi?istek=1')
  // Kaymanın yönü ilk karede belli olur: panel ekranın sağında başlar.
  const starts = () => page.evaluate(() => new Promise<string[]>(done => {
    const seen: string[] = []
    const box = document.querySelector('dialog[aria-label="Bildirimler"]')!
    box.addEventListener('transitionrun', event => {
      if (event.target !== event.currentTarget || (event as TransitionEvent).propertyName !== 'transform') return
      const motion = (event.target as Element).getAnimations().find(item => (item as CSSTransition).transitionProperty === 'transform')!
      seen.push(...(motion.effect as KeyframeEffect).getKeyframes().map(({ transform }) => String(transform)))
      done(seen)
    })
    ;(box.matches('[open]') ? box.querySelector<HTMLElement>('h2 + button')! : document.querySelector<HTMLElement>('header button[aria-label^="Bildirimler"]')!).click()
  }))
  expect(await starts()).toEqual(['translateX(100%)', 'none'])
  const [left, right] = await edges(page)
  expect([left! > 0, right]).toEqual([true, 0])
  expect(await starts()).toEqual(['none', 'translateX(100%)'])
  await expect(panel(page)).toBeHidden()
})

test('hareketi azalt açıkken panel kaymadan açılır ve kapanır', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/onizleme/lobi?istek=1')
  await bell(page).click()
  expect(await panel(page).evaluate(box => box.getAnimations({ subtree: true }).length)).toBe(0)
  await expect(panel(page)).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()
})

test('kapatma düğmesi, Escape ve boş zemin paneli kapatır, odak zile döner', async ({ page }) => {
  await page.goto('/onizleme/lobi?istek=1')
  const ways = [
    () => panel(page).getByRole('button', { name: 'Kapat' }).click(),
    () => page.keyboard.press('Escape'),
    () => page.mouse.click(10, 400),
  ]
  for (const close of ways) {
    await bell(page).click()
    // İlk odak kabul düğmesinde değildir, yinelenen Enter isteği yanıtlamaz.
    await expect(panel(page).getByRole('button', { name: 'Kapat' })).toBeFocused()
    await edges(page)
    await close()
    await expect(panel(page)).toBeHidden()
    await expect(bell(page)).toBeFocused()
  }
})

test('istek panelden yanıtlanır, sayı düşer ve sonuç okunur', async ({ page }) => {
  await page.goto('/onizleme/lobi?istek=2')
  await bell(page).click()
  await expect(panel(page).getByRole('listitem')).toHaveCount(2)
  await expect(panel(page).getByRole('listitem').first()).toContainText('7 dakika önce')
  await panel(page).getByRole('button', { name: 'Kabul et, Вера Щеглова-Жук' }).click()
  await expect(note(page)).toHaveText('Вера Щеглова-Жук artık arkadaşın.')
  await expect(note(page)).toBeFocused()
  await panel(page).getByRole('button', { name: 'Sil, Çağrı Gümüşoğlu' }).click()
  await expect(note(page)).toHaveText('İstek silindi.')
  await expect(panel(page).getByText(/^Bildirimin yok\./)).toBeVisible()
  await panel(page).getByRole('button', { name: 'Kapat' }).click()
  await expect(bell(page)).toHaveAccessibleName('Bildirimler')
})

test('yanıt gitmezse istek yerinde kalır ve nedeni yazar', async ({ page }) => {
  await page.goto('/onizleme/lobi?istek=1&hata=baglanti')
  await bell(page).click()
  await panel(page).getByRole('button', { name: /^Kabul et/ }).click()
  await expect(note(page)).toBeFocused()
  await expect(note(page)).not.toBeEmpty()
  await expect(panel(page).getByRole('listitem')).toHaveCount(1)
})

test('kabul haberi açılınca görüldü sayılır, o açılışta yine yeni görünür', async ({ page }) => {
  await page.goto('/onizleme/lobi?kabul=2')
  await expect(bell(page)).toHaveAccessibleName('Bildirimler, 1 yeni')
  for (const fresh of [1, 0]) {
    await bell(page).click()
    await expect(panel(page).getByRole('listitem').first()).toContainText('Çağrı Gümüşoğlu arkadaşlık isteğini kabul etti.')
    await expect(panel(page).getByText('Yeni', { exact: true })).toHaveCount(fresh)
    await panel(page).getByRole('button', { name: 'Kapat' }).click()
    await expect(bell(page)).toHaveAccessibleName('Bildirimler')
  }
})

test('profilde zil ve Arkadaşlarım bölümü aynı isteği gösterir', async ({ page }) => {
  await page.goto('/onizleme/profil')
  await expect(bell(page)).toHaveAccessibleName('Bildirimler, 3 yeni')
  await bell(page).click()
  await panel(page).getByRole('button', { name: 'Kabul et, Çağrı Gümüşoğlu' }).click()
  await panel(page).getByRole('button', { name: 'Arkadaşlarımı aç' }).click()
  await expect(panel(page)).toBeHidden()
  await expect(page.getByRole('tab', { name: 'Arkadaşlarım 1 yeni istek' })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('button', { name: 'Sil, Деда' }).click()
  await expect(bell(page)).toHaveAccessibleName('Bildirimler')
})

test.describe('maç daveti', () => {
  const banner = (page: Page) => page.getByRole('complementary', { name: 'Maç daveti' })

  test('kutudan yanıtlanır, birkaç davetten en yenisi görünür ve hepsi zildedir', async ({ page }) => {
    await page.goto('/onizleme/lobi?cagri=2&istek=1')
    await expect(bell(page)).toHaveAccessibleName('Bildirimler, 3 yeni')
    await expect(banner(page).getByRole('alert')).toHaveText('Вера Щеглова-Жук seni maça davet ediyor.')
    await banner(page).getByRole('button', { name: 'Reddet, Вера Щеглова-Жук' }).click()
    await expect(banner(page).getByRole('alert')).toHaveText('Çağrı Gümüşoğlu seni maça davet ediyor.')
    await bell(page).click()
    await expect(panel(page).getByRole('listitem')).toHaveCount(2)
    await expect(panel(page).getByRole('listitem').first()).toContainText('Çağrı Gümüşoğlu seni maça davet ediyor.')
    await panel(page).getByRole('button', { name: 'Reddet, Çağrı Gümüşoğlu' }).click()
    await expect(note(page)).toHaveText('Davet reddedildi.')
    await panel(page).getByRole('button', { name: 'Kapat' }).click()
    await expect(banner(page)).toHaveCount(0)
  })

  test('yanıt gitmezse davet durur ve nedeni yazar', async ({ page }) => {
    await page.goto('/onizleme/lobi?cagri=1&hata=baglanti')
    await banner(page).getByRole('button', { name: /^Kabul et/ }).click()
    await expect(banner(page).getByRole('alert')).not.toContainText('davet ediyor')
    await expect(banner(page).getByRole('button', { name: /^Kabul et/ })).toBeEnabled()
  })
})

for (const locale of ['tr-TR', 'ru-RU']) {
  test.describe(locale, () => {
    test.use({ locale })

    test('zil ve panel her telefonda sığar', async ({ page }) => {
      for (const viewport of phoneSizes) {
        await page.setViewportSize(viewport)
        for (const path of ['/onizleme/lobi?istek=12&kabul=3', '/onizleme/lobi?cagri=2', '/onizleme/profil']) {
          await page.goto(path)
          if (path.includes('lobi')) await expectFits(page, viewport)
          const bar = await page.getByRole('banner').evaluate(header => {
            const boxes = [...header.querySelectorAll('button')].filter(({ offsetParent }) => offsetParent).map(item => item.getBoundingClientRect())
            return { overlap: boxes.some((box, i) => i > 0 && box.left < boxes[i - 1]!.right - 0.5), right: Math.max(...boxes.map(({ right }) => right)), wide: document.documentElement.scrollWidth }
          })
          expect(bar, `${path} ${viewport.width}`).toMatchObject({ overlap: false, wide: viewport.width })
          expect(bar.right).toBeLessThanOrEqual(viewport.width - 15)
          await bell(page).click()
          const [left, right] = await edges(page)
          expect([left! >= 40, right], `${path} ${viewport.width}`).toEqual([true, 0])
          await expect(panel(page).getByRole('button', { name: /^(Kapat|Закрыть)$/ })).toBeInViewport({ ratio: 1 })
          expect(await panel(page).evaluate(box => Math.max(...[box, ...box.querySelectorAll('div, li')].map(item => item.scrollWidth - item.clientWidth)))).toBeLessThanOrEqual(0)
          // Avatar kare kalır, esnerse çerçevesi yazıyı örter.
          expect(await panel(page).getByRole('listitem').evaluateAll(rows => rows.map(row => row.firstElementChild!.getBoundingClientRect()).every(({ width, height }) => Math.abs(width - height) < 1))).toBe(true)
          for (const button of await panel(page).getByRole('button').all()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44)
          // Uzun liste panelin içinde sonuna kadar kayar.
          const last = panel(page).getByRole('button').last()
          await last.scrollIntoViewIfNeeded()
          // Kaydırma tam piksele yuvarlanır, düğmenin yirmide bir pikseli dışarıda kalabilir.
          await expect(last).toBeInViewport({ ratio: 0.99 })
        }
      }
    })

    test('davet kutusu ve davet bekleme ekranı her boyutta sığar', async ({ page }) => {
      for (const query of ['?cagri=2', '?ekran=arama&cagri=1', '?ekran=oda&cagri=1', '?ekran=cagrildi', '?ekran=cagrildi&hata=baglanti', '?ekran=arkadas']) {
        await page.goto(`/onizleme/lobi${query}`)
        for (const size of screenSizes) await expectFits(page, size)
      }
    })
  })
}

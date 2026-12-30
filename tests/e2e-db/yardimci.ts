import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'
import { dayOf } from '@/daily'
import type { SentMail } from '../sahte-gmail.ts'

export const newEmail = () => `oyuncu-${randomBytes(6).toString('hex')}@example.test`
/** Koşular ve tarayıcılar arasında çakışmayan ad. Harfe çevrilir, çünkü benzer rakam ve harfler aynı ad sayılır. */
export const newName = (prefix: string) => prefix + [...randomBytes(8)].map(byte => 'abcdefgh'[byte % 8]).join('')

export function mailsTo(email: string): SentMail[] {
  const file = new URL('../../.artifacts/e2e-posta/' + encodeURIComponent(email), import.meta.url)
  return existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line) as SentMail) : []
}
export const lastCode = (email: string) => /\d{6}/.exec(mailsTo(email).at(-1)!.subject)![0]

export const texts = {
  tr: { email: 'E-posta adresin', send: 'Kodu gönder', register: 'Kayıt ol', code: 'Onay kodu', password: 'Şifren', finish: 'Kaydı tamamla', signIn: 'Giriş yap', name: 'Takma ad', next: 'Devam et', setup: 'Masada kim olacaksın?', lobby: 'Masa hazır' },
  ru: { email: 'Ваша электронная почта', send: 'Получить код', register: 'Регистрация', code: 'Код подтверждения', password: 'Пароль', finish: 'Создать аккаунт', signIn: 'Войти', name: 'Псевдоним', next: 'Продолжить', setup: 'Кем вы будете за доской?', lobby: 'Доска готова' },
}

/** Bütün test üyelerinin şifresi. */
export const password = 'masadaki sedef pul'

/** Günlük sandık lobiye ilk girişte kendiliğinden açılıp düğmeleri örter. Onu denetlemeyen testte bugün açılmış sayılır. */
const quietChest = (page: Page) => page.evaluate(day => localStorage.setItem('tavla-gunluk', day), dayOf(new Date()))

/** Yeni hesap açar: adres, e-postadaki kod ve şifre. */
export async function signUp(page: Page, email: string, t = texts.tr, path = '/', quiet = true) {
  // Her tarayıcı ayrı ağdan gelir. Yoksa bütün testler aynı IP'nin saatlik kod sınırını paylaşırdı.
  await page.context().setExtraHTTPHeaders({ 'x-real-ip': `10.${[...randomBytes(3)].join('.')}` })
  await page.goto(path)
  if (quiet) await quietChest(page)
  await page.getByRole('button', { name: t.register }).click()
  await page.getByLabel(t.email).fill(email)
  await page.getByRole('button', { name: t.send }).click()
  await expect(page.getByLabel(t.code)).toBeFocused()
  await page.getByLabel(t.code).fill(lastCode(email))
  await page.getByLabel(t.password, { exact: true }).fill(password)
  await page.getByRole('button', { name: t.finish }).click()
}

/** Üye, açık giriş ekranında şifresiyle girer. Kod istenmez. */
export async function signIn(page: Page, email: string, t = texts.tr) {
  await quietChest(page)
  await page.getByLabel(t.email).fill(email)
  await page.getByLabel(t.password, { exact: true }).fill(password)
  await page.getByRole('button', { name: t.signIn, exact: true }).click()
}

/** Yeni üye olur. Giriş hangi adreste başladıysa orada biter, `path` verilirse sonraki ekranı çağıran denetler. */
export async function join(page: Page, email: string, name: string, t = texts.tr, path?: string, quiet = true) {
  await signUp(page, email, t, path, quiet)
  await expect(page.getByRole('heading', { name: t.setup })).toBeVisible()
  await page.getByLabel(t.name).fill(name)
  await page.getByRole('button', { name: t.next }).click()
  if (!path) await expect(page.getByRole('heading', { name: t.lobby })).toBeVisible()
}

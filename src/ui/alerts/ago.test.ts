import { expect, test } from 'vitest'
import { ago } from './ago'

const now = Date.parse('2026-12-30T12:00:00Z')

test.each([
  ['2026-12-30T11:59:30Z', 'şimdi', 'сейчас'],
  ['2026-12-30T12:03:00Z', 'şimdi', 'сейчас'],
  ['2026-12-30T11:55:00Z', '5 dakika önce', '5 минут назад'],
  ['2026-12-30T09:10:00Z', '2 saat önce', '2 часа назад'],
  ['2026-12-29T11:00:00Z', 'dün', 'вчера'],
  ['2026-12-09T12:00:00Z', '21 gün önce', '21 день назад'],
])('%s', (at, tr, ru) => {
  expect([ago(at, now, 'tr'), ago(at, now, 'ru')]).toEqual([tr, ru])
})

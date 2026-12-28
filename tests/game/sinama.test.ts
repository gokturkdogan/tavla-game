import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { replay } from '@/game'
import { invariants, playSeed, type Coverage } from './sinama'

/** Kırılan bir tohumu tek başına denemek için: MOTOR_TOHUM=17 pnpm test sinama */
const only = process.env.MOTOR_TOHUM
const seeds = only ? [Number(only)] : Array.from({ length: 24 }, (_, i) => i + 1)

it(`${seeds.length} tohumlu elde değişmezler korunur`, { timeout: 60_000 }, () => {
  const total = seeds.map(seed => playSeed(seed, '.artifacts/motor')).reduce((sum, coverage) =>
    Object.fromEntries(Object.entries(sum).map(([key, count]) => [key, count + coverage[key as keyof Coverage]])) as Coverage)
  if (only) return
  expect(total.durum).toBeGreaterThanOrEqual(1000)
  // Rastgele eller kuralların zor köşelerine gerçekten uğramış olmalı.
  expect(Object.entries(total).filter(([, count]) => count < 20)).toEqual([])
})

it('bozulan değişmez kısa hata verir, döküm aynı durumu yeniden kurar', () => {
  const dir = mkdtempSync(join(tmpdir(), 'motor-'))
  const broken = { ...invariants, deneme: ({ actions }: { actions: readonly unknown[] }) => (actions.length === 12 ? 'bilerek' : null) }
  expect(() => playSeed(3, dir, broken)).toThrow(/^tohum 3 · adım 12 · deneme$/)
  const dump = JSON.parse(readFileSync(join(dir, 'tohum-3.json'), 'utf8'))
  expect(dump).toMatchObject({ tohum: 3, adim: 12, bozulan: 'deneme', ayrinti: 'bilerek' })
  expect(replay(dump.eylemler)).toEqual({ ok: true, state: dump.sonra })
})

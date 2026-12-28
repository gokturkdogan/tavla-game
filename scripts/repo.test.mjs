import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const run = (file, ...args) => spawnSync(process.execPath, [
  fileURLToPath(new URL(file, import.meta.url)), ...args
], { encoding: 'utf8', timeout: 10000 })
const ids = Array.from({length: 16}, (_, i) => String(i + 1).padStart(2, '0'))

test('kurallar, bağlam bütçesi, ayar ve belge yapısı', () => {
  const r = run('repo-check.mjs')
  assert.equal(r.status, 0, r.stderr)
})
test('liste yalnızca sıralı 16 başlığı gösterir', () => {
  const r = run('faz.mjs', '--list')
  assert.equal(r.status, 0)
  assert.deepEqual(r.stdout.trim().split(/\r?\n/).map(x => x.slice(0, 6)), ids.map(n => 'FAZ ' + n))
})
test('her çağrı tam olarak seçilen fazı döndürür', () => {
  for (const id of ids) {
    const r = run('faz.mjs', id)
    assert.equal(r.status, 0)
    const expected = readFileSync(new URL('../docs/phases/' + id + '.md', import.meta.url), 'utf8')
    assert.ok(r.stdout === expected, 'Yanlış içerik: ' + id)
    assert.equal(r.stdout.match(/^# FAZ /gm)?.length, 1)
  }
})
test('numara dışı metin, fazla argüman ve yol verilince çıktı yok', () => {
  for (const args of [[], ['00'], ['17'], ['2'], ['02','03'], ['../STATE'], ['--list','01'], ['02;echo']]) {
    const r = run('faz.mjs', ...args)
    assert.equal(r.status, 2)
    assert.equal(r.stdout, '')
  }
})

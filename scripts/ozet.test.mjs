import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('ozet.mjs', import.meta.url))
const logOf = name => new URL('../.artifacts/log/' + name + '.log', import.meta.url)
const lines = text => text.trimEnd().split('\n')
const run = (name, ...command) => spawnSync(process.execPath, [script, name, ...command], { encoding: 'utf8', timeout: 10000 })
const node = (t, name, code) => {
  t.after(() => rmSync(logOf(name), { force: true }))
  return run(name, process.execPath, '-e', code)
}

test('başarıda en çok 5 satır özet, tüm çıktı logda', t => {
  const r = node(t, 'ozet-t-ok', `
    for (let i = 0; i < 300; i++) console.log('ayrıntı ' + i)
    for (let i = 1; i < 9; i++) console.log(i + ' passed')`)
  assert.equal(r.status, 0)
  assert.equal(r.stderr, '')
  assert.equal(lines(r.stdout).length, 5)
  assert.match(r.stdout, /^OK · ozet-t-ok · .*\.artifacts\/log\/ozet-t-ok\.log\n/)
  assert.match(r.stdout, /8 passed/)
  assert.doesNotMatch(r.stdout, /ayrıntı/)
  assert.equal(lines(readFileSync(logOf('ozet-t-ok'), 'utf8')).length, 308)
})

test('hatada ilk anlamlı hatadan en çok 40 satır, log yolu ve aynı çıkış kodu', t => {
  const r = node(t, 'ozet-t-hata', `
    for (let i = 0; i < 50; i++) console.log('hazırlık ' + i)
    console.log('0 errors')
    console.log('')
    console.log('src/a.ts')
    console.log('  1:1 warning önemsiz')
    console.error('  2:1 error ilk sorun Ğİşı')
    for (let i = 0; i < 90; i++) console.error('iz ' + i)
    process.exitCode = 7`)
  assert.equal(r.status, 7)
  assert.equal(r.stdout, '')
  const out = lines(r.stderr)
  assert.equal(out.length, 41)
  assert.deepEqual(out.slice(0, 3), ['src/a.ts', '  2:1 error ilk sorun Ğİşı', 'iz 0'])
  assert.match(out.at(-1), /^HATA · ozet-t-hata · çıkış 7 · .*\.artifacts\/log\/ozet-t-hata\.log$/)
})

test('tanınan hata yoksa son satırlar gösterilir', t => {
  const r = node(t, 'ozet-t-son', `console.log('bir'); console.log('iki'); process.exitCode = 3`)
  assert.equal(r.status, 3)
  assert.deepEqual(lines(r.stderr).slice(0, 2), ['bir', 'iki'])
})

test('kabuk zinciri ilk hatanın kodunu korur', t => {
  t.after(() => rmSync(logOf('ozet-t-zincir'), { force: true }))
  const r = run('ozet-t-zincir', 'exit 5 && echo olmamalı')
  assert.equal(r.status, 5)
  assert.doesNotMatch(r.stderr, /olmamalı/)
})

test('bulunamayan komut 127, hatalı kullanım 2 döndürür', t => {
  t.after(() => rmSync(logOf('ozet-t-yok'), { force: true }))
  const r = run('ozet-t-yok', 'olmayan-komut-sedef', 'x')
  assert.equal(r.status, 127)
  assert.match(r.stderr, /Komut başlatılamadı/)
  for (const args of [[], ['ad'], ['../kacis', 'node']]) {
    const bad = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' })
    assert.equal(bad.status, 2)
  }
  assert.equal(existsSync(new URL('../.artifacts/kacis.log', import.meta.url)), false)
})

test('durdurma sinyali alt sürece iletilir', async t => {
  t.after(() => rmSync(logOf('ozet-t-sinyal'), { force: true }))
  const child = spawn(process.execPath, [script, 'ozet-t-sinyal', process.execPath, '-e', `console.log('hazır'); setInterval(() => {}, 1000)`])
  const closed = new Promise(resolve => child.on('close', resolve))
  const deadline = Date.now() + 8000
  const ready = () => existsSync(logOf('ozet-t-sinyal')) && readFileSync(logOf('ozet-t-sinyal'), 'utf8').includes('hazır')
  while (!ready() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 25))
  child.kill('SIGTERM')
  assert.equal(await closed, 143)
})

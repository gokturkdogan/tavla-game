import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { adimlariOku } from './ekran-adim.mjs'

const kok = fileURLToPath(new URL('../', import.meta.url))
const kos = (betik, ...args) => spawnSync(process.execPath, ['scripts/' + betik, ...args], { cwd: kok, encoding: 'utf8', timeout: 20_000 })
const satirlar = dosya => readFileSync(new URL('../' + dosya, import.meta.url), 'utf8').split('\n')

test('harita verdiği satır aralığında o sembolü bulur', () => {
  const { status, stdout } = kos('harita.mjs', 'src/shop.ts')
  assert.equal(status, 0)
  const satir = stdout.split('\n').find(x => x.includes('boardSeenBy'))
  const no = Number(/^\s*(\d+)/.exec(satir)?.[1])
  assert.match(satirlar('src/shop.ts')[no - 1], /boardSeenBy/)
  assert.ok(stdout.length < satirlar('src/shop.ts').join('\n').length / 2, 'Harita dosyadan belirgin kısa olmalı')
})
test('harita -s yalnız sembolün kodunu verir, bulamazsa hata koduyla çıkar', () => {
  const { status, stdout } = kos('harita.mjs', '-s', 'isAvatarId', 'src/avatars.ts')
  assert.equal(status, 0)
  assert.match(stdout, /export function isAvatarId/)
  assert.doesNotMatch(stdout, /isSpecialAvatar/)
  assert.equal(kos('harita.mjs', '-s', 'olmayanAd', 'src/avatars.ts').status, 1)
  assert.equal(kos('harita.mjs').status, 2)
})
test('konu aksansız yazılan başlığı bulur ve bağlı kararı getirir', () => {
  const { status, stdout } = kos('konu.mjs', 'mac', 'ekrani')
  assert.equal(status, 0)
  assert.match(stdout, /docs\/YOLLAR\.md:/)
  assert.match(stdout, /docs\/DECISIONS\.md:/)
  assert.notEqual(kos('konu.mjs', 'olmayankonu').status, 0)
})
test('konu çıktısı kabuk sınırına sığar', () => {
  const basliklar = satirlar('docs/YOLLAR.md').filter(x => x.startsWith('## ')).map(x => x.slice(3))
  assert.ok(basliklar.length > 5)
  for (const baslik of basliklar) {
    const { status, stdout } = kos('konu.mjs', ...baslik.split(' '))
    assert.equal(status, 0, baslik)
    assert.ok(stdout.length < 6000, `${baslik} · ${stdout.length} karakter`)
  }
})
test('kontrol tanımadığı seçenekle hiçbir şey koşmaz', () => {
  const { status, stdout } = kos('kontrol.mjs', '--hizli')
  assert.equal(status, 2)
  assert.equal(stdout, '')
})
test('ekran adımları sırayla okunur, anlaşılmayan adım reddedilir', () => {
  assert.deepEqual(adimlariOku('tikla:Ayarlar|Настройки; bekle:300; yaz:Ad=Ali: Veli;'), [
    { tur: 'tikla', deger: 'Ayarlar|Настройки' }, { tur: 'bekle', deger: '300' }, { tur: 'yaz', deger: 'Ad=Ali: Veli' },
  ])
  for (const metin of ['tikla', 'tikla:', 'bekle:uzun', 'zipla:3', 'constructor:1', 'masa:6-5', 'surukle:1,2']) assert.throws(() => adimlariOku(metin), /Adım anlaşılmadı/, metin)
})

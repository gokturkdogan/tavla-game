import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { create } from 'fontkit'
import sharp from 'sharp'
import { avatarIds, avatarSrc, freeAvatarIds, specialAvatarIds, stillAvatarSrc } from '../src/avatars.ts'
import { brand } from '../src/brand.ts'
import { avatarNames } from '../src/i18n/avatar-names.ts'
import { avatarKimlikleri } from './marka/avatarlar.mjs'
import { masaGorseli } from './marka/masa.mjs'
import { ozelKimlikler } from './marka/ozel-avatarlar.mjs'
import { icoBoyutlari, pngDosyalari, svgDosyalari } from './marka/uret.mjs'

const oku = yol => readFileSync(new URL('../' + yol, import.meta.url))
const sirala = liste => [...liste].sort()

test('SVG dosyaları ana çizimle aynı ve bağımsız', () => {
  for (const [yol, icerik] of Object.entries(svgDosyalari())) {
    const diskte = oku(yol).toString('utf8')
    assert.ok(diskte === icerik, yol + ' güncel değil. pnpm marka çalıştır.')
    assert.doesNotMatch(diskte.replace('http://www.w3.org/2000/svg', ''), /https?:|<script|<image|<text|NaN|undefined/, yol)
  }
})

test('24 avatarın kimliği, dosyası ve iki dilde benzersiz adı eşleşir', () => {
  assert.equal(avatarIds.length, 24)
  assert.deepEqual(sirala(avatarKimlikleri), sirala(freeAvatarIds))
  assert.deepEqual(sirala(ozelKimlikler), sirala(specialAvatarIds))
  const dosyalar = [...avatarIds.map(avatarSrc), ...specialAvatarIds.map(stillAvatarSrc)].map(yol => yol.replace('/avatars/', ''))
  assert.deepEqual(sirala(readdirSync(new URL('../public/avatars/', import.meta.url))), sirala(dosyalar))
  for (const [dil, adlar] of Object.entries(avatarNames)) {
    assert.deepEqual(sirala(Object.keys(adlar)), sirala(avatarIds), dil)
    assert.equal(new Set(Object.values(adlar)).size, 24, dil)
  }
})

test('yalnız altınla alınan avatar oynar, azaltılmış hareketteki eşi durur', () => {
  for (const id of avatarIds) {
    const cizim = oku('public' + avatarSrc(id)).toString('utf8')
    assert.equal(/<animate/.test(cizim), specialAvatarIds.includes(id), id)
    assert.doesNotMatch(oku('public' + stillAvatarSrc(id)).toString('utf8'), /<animate/, id)
    assert.ok(cizim.length < 24_000, id + ' ' + cizim.length + ' bayt')
  }
})

test('PNG simgeler gerçek boyutta, iOS ve maskable zemini opak', async () => {
  for (const [yol, [, boyut]] of Object.entries(pngDosyalari)) {
    const veri = oku(yol)
    const { format, width, height } = await sharp(veri).metadata()
    assert.deepEqual([format, width, height], ['png', boyut, boyut], yol)
    const { isOpaque } = await sharp(veri).stats()
    assert.equal(isOpaque, !yol.includes('/icon-'), yol)
  }
})

test('masa görseli saydam zeminli, doğru boyutta ve ilk açılış için hafif', async () => {
  const { yol, ...boyut } = masaGorseli
  const veri = oku(yol)
  const { format, width, height } = await sharp(veri).metadata()
  assert.deepEqual({ format, width, height }, { format: 'webp', ...boyut })
  const { isOpaque, channels } = await sharp(veri).stats()
  assert.equal(isOpaque, false)
  assert.ok(channels[0].stdev > 20, 'boş kare')
  // Gölge dosya sınırında kesilirse sayfada kutu izi görünür.
  const alfa = await sharp(veri).extractChannel('alpha').raw().toBuffer()
  const kenar = alfa.filter((_, i) => i < width || i >= alfa.length - width || i % width === 0 || i % width === width - 1)
  assert.ok(Math.max(...kenar) <= 2, 'kenarda alfa ' + Math.max(...kenar))
  assert.ok(veri.length < 160_000, veri.length + ' bayt')
})

test('favicon.ico her boyut için ayrı görüntü taşır', async () => {
  const ico = oku('src/app/favicon.ico')
  assert.equal(ico.readUInt16LE(2), 1)
  assert.equal(ico.readUInt16LE(4), icoBoyutlari.length)
  for (const [i, boyut] of icoBoyutlari.entries()) {
    const k = 6 + 16 * i
    const konum = ico.readUInt32LE(k + 12)
    const { width, height } = await sharp(ico.subarray(konum, konum + ico.readUInt32LE(k + 8))).metadata()
    assert.deepEqual([ico.readUInt8(k), width, height], [boyut, boyut, boyut])
  }
})

test('yazı tipleri Türkçe, Kiril ve katalog metinlerini eksiksiz çizer', () => {
  const kataloglar = readdirSync(new URL('../src/i18n/', import.meta.url), { recursive: true })
    .filter(ad => ad.endsWith('.ts') && !ad.endsWith('.test.ts'))
    .map(ad => oku('src/i18n/' + ad).toString('utf8')).join('')
  const metin = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZabcçdefgğhıijklmnoöprsştuüvyzâîû0123456789₺₽«»“”–—…№' +
    'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя' + kataloglar.replace(/\s/g, '')
  for (const dosya of ['cormorant-600.woff2', 'onest-400-700.woff2']) {
    const font = create(oku('src/app/fonts/' + dosya))
    const eksik = [...new Set(metin)].filter(harf => !font.hasGlyphForCodePoint(harf.codePointAt(0)))
    assert.deepEqual(eksik, [], dosya)
  }
})

test('CSS marka renkleri tek kaynakla aynı', () => {
  const css = oku('src/app/globals.css').toString('utf8')
  for (const [ad, renk] of Object.entries(brand.colors)) {
    assert.match(css, new RegExp(`--brand-${ad}: ${renk};`, 'i'))
  }
})

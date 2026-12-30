// Tüm marka varlıklarını ana vektörden üretir. Kullanım: pnpm marka
// İçe aktarıldığında dosya yazmaz, test aynı çıktıyı diskle karşılaştırır.
import { readFileSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { create } from 'fontkit'
import sharp from 'sharp'
import { brand } from '../../src/brand.ts'
import { afis } from './afis.mjs'
import { amblemler } from './amblem.mjs'
import { avatarKimlikleri, avatarSvg } from './avatarlar.mjs'
import { cerceveKimlikleri, cerceveSvg } from './cerceveler.mjs'
import { ifadeKimlikleri, ifadeSvg } from './ifadeler.mjs'
import { ozelKimlikler, ozelSvg } from './ozel-avatarlar.mjs'
import { imza, teknolojiler, yolculuk } from './readme.mjs'

const kok = new URL('../../', import.meta.url)

/** Marka adını başlık yazı tipinin çizgilerine çevirir. Dosya yazı tipi yüklemeden aynı görünür. */
function markaYazisi(renk) {
  const font = create(readFileSync(new URL('src/app/fonts/cormorant-600.woff2', kok)))
  const { glyphs, positions } = font.layout(brand.name)
  const n = v => +v.toFixed(1)
  let x = 0
  const yollar = glyphs.map((glyph, i) => {
    const d = glyph.path.translate(x + positions[i].xOffset, 0).scale(1, -1).toSVG()
    x += positions[i].xAdvance
    return d.replace(/-?\d+\.\d+/g, v => n(Number(v)))
  })
  const ust = Math.round(font.ascent)
  const alt = Math.round(-font.descent)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-ust} ${Math.ceil(x)} ${ust + alt}"><path fill="${renk}" d="${yollar.join('')}"/></svg>\n`
}

export function svgDosyalari() {
  return {
    'src/app/icon.svg': amblemler.kucuk,
    'public/brand/amblem-koyu.svg': amblemler.koyu,
    'public/brand/amblem-acik.svg': amblemler.acik,
    'public/brand/amblem-tek-renk.svg': amblemler.tekRenk,
    'docs/media/banner.svg': afis,
    'docs/media/tech.svg': teknolojiler,
    'docs/media/flow.svg': yolculuk,
    'docs/media/developer.svg': imza,
    'public/brand/marka-yazisi-koyu.svg': markaYazisi(brand.colors.sedef),
    'public/brand/marka-yazisi-acik.svg': markaYazisi(brand.colors.petrol),
    ...Object.fromEntries(avatarKimlikleri.map(id => [`public/avatars/${id}.svg`, avatarSvg(id)])),
    ...Object.fromEntries(cerceveKimlikleri.map(id => [`public/frames/${id}.svg`, cerceveSvg(id)])),
    ...Object.fromEntries(ozelKimlikler.flatMap(id => [[`public/avatars/${id}.svg`, ozelSvg(id)], [`public/avatars/${id}-sabit.svg`, ozelSvg(id, false)]])),
    ...Object.fromEntries(ifadeKimlikleri.flatMap(id => [[`public/says/${id}.svg`, ifadeSvg(id)], [`public/says/${id}-sabit.svg`, ifadeSvg(id, false)]])),
  }
}

export const pngDosyalari = {
  'src/app/apple-icon.png': [amblemler.apple, 180],
  'public/icons/icon-192.png': [amblemler.uygulama, 192],
  'public/icons/icon-512.png': [amblemler.uygulama, 512],
  'public/icons/maskable-192.png': [amblemler.maskable, 192],
  'public/icons/maskable-512.png': [amblemler.maskable, 512],
  'public/icons/rozet-96.png': [amblemler.rozet, 96],
}
export const icoBoyutlari = [16, 32, 48]

const png = (svg, boyut) =>
  sharp(Buffer.from(svg), { density: 72 * boyut / 96 }).resize(boyut, boyut).png({ compressionLevel: 9 }).toBuffer()

/** ICO kabı: 6 bayt başlık, her boyut için 16 bayt kayıt, ardından PNG verileri. */
function ico(resimler) {
  const bas = Buffer.alloc(6 + 16 * resimler.length)
  bas.writeUInt16LE(1, 2)
  bas.writeUInt16LE(resimler.length, 4)
  let konum = bas.length
  resimler.forEach(({ boyut, veri }, i) => {
    const k = 6 + 16 * i
    bas.writeUInt8(boyut, k)
    bas.writeUInt8(boyut, k + 1)
    bas.writeUInt16LE(1, k + 4)
    bas.writeUInt16LE(32, k + 6)
    bas.writeUInt32LE(veri.length, k + 8)
    bas.writeUInt32LE(konum, k + 12)
    konum += veri.length
  })
  return Buffer.concat([bas, ...resimler.map(r => r.veri)])
}

async function uret() {
  const pngler = Object.entries(pngDosyalari).map(async ([yol, [svg, boyut]]) => [yol, await png(svg, boyut)])
  const icoVerisi = Promise.all(icoBoyutlari.map(async boyut => ({ boyut, veri: await png(amblemler.kucuk, boyut) })))
  const dosyalar = [
    ...Object.entries(svgDosyalari()),
    ...await Promise.all(pngler),
    ['src/app/favicon.ico', ico(await icoVerisi)],
  ]
  await Promise.all(dosyalar.map(async ([yol, veri]) => {
    const hedef = new URL(yol, kok)
    await mkdir(new URL('.', hedef), { recursive: true })
    await writeFile(hedef, veri)
  }))
  console.log(`OK · ${dosyalar.length} marka dosyası · ${avatarKimlikleri.length + ozelKimlikler.length} avatar · ${cerceveKimlikleri.length} çerçeve · ${ifadeKimlikleri.length} ifade`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await uret()

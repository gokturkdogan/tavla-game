// Giriş ve lobideki masa görselini gerçek 3D sahneden çeker. Kullanım: pnpm marka:masa [--url http://localhost:3000]
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { sayfaHazir, sunucuAc, tarayiciAc } from '../onizleme.mjs'

export const masaGorseli = { yol: 'public/brand/masa.webp', width: 1280, height: 960 }

/** Kenar payında gölgeyi sıfıra indiren maske. Masa bu payın içine girmez, yalnız gölge yumuşar. */
function kenarMaskesi({ width, height }) {
  const pay = width * 0.05
  const yumusak = uzaklik => { const t = Math.min(1, uzaklik / pay); return t * t * (3 - 2 * t) }
  const maske = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      maske[(y * width + x) * 4 + 3] = 255 * yumusak(Math.min(x, width - 1 - x)) * yumusak(Math.min(y, height - 1 - y))
    }
  }
  return { input: maske, raw: { width, height, channels: 4 }, blend: 'dest-in' }
}

async function cek(url) {
  const sunucu = await sunucuAc(url)
  const tarayici = await tarayiciAc()
  try {
    const sayfa = await tarayici.newPage({ viewport: { width: masaGorseli.width / 2, height: masaGorseli.height / 2 }, deviceScaleFactor: 2 })
    const yanit = await sayfa.goto(sunucu.url + '/onizleme/masa?kare')
    if (!yanit?.ok()) throw new Error(`Önizleme ${yanit?.status()} döndürdü.`)
    await sayfaHazir(sayfa)
    // Zemin rengi sayfadan gelir, görselde yalnız masa ve gölgesi kalır.
    await sayfa.addStyleTag({ content: 'html{background:none!important}' })
    const png = await sayfa.screenshot({ omitBackground: true })
    const webp = await sharp(png).composite([kenarMaskesi(masaGorseli)]).webp({ quality: 80, alphaQuality: 100, effort: 6 }).toBuffer()
    await writeFile(new URL('../../' + masaGorseli.yol, import.meta.url), webp)
    console.log(`OK · ${masaGorseli.yol} · ${Math.round(webp.length / 1024)} KB`)
  } finally {
    await tarayici.close()
    sunucu.kapat()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await cek(parseArgs({ options: { url: { type: 'string' } } }).values.url)
}

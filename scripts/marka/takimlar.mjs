// Mağazadaki pul, zar ve tahta takımlarının görsellerini masadaki 3D modellerin kendisinden çeker. Kullanım: pnpm marka:takim [--url http://localhost:3000]
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { sunucuAc, tarayiciAc } from '../onizleme.mjs'

export const takimGorseli = { klasor: 'public/sets', width: 560, height: 400 }

async function cek(url) {
  const sunucu = await sunucuAc(url)
  const tarayici = await tarayiciAc()
  try {
    const { klasor: yol, ...boyut } = takimGorseli
    const klasor = new URL(`../../${yol}/`, import.meta.url)
    await mkdir(klasor, { recursive: true })
    const sayfa = await tarayici.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 })
    const yanit = await sayfa.goto(sunucu.url + '/onizleme/takim')
    if (!yanit?.ok()) throw new Error(`Önizleme ${yanit?.status()} döndürdü.`)
    await sayfa.locator('[data-takim][data-hazir="true"]').first().waitFor({ timeout: 60_000 })
    // Çizim doğrudan canvas'tan okunur, sayfanın zemini görsele karışmaz.
    const cizimler = await sayfa.locator('[data-takim]').evaluateAll(ogeler => ogeler.map(oge => [oge.dataset.takim, oge.toDataURL('image/png')]))
    for (const [ad, veri] of cizimler) {
      const webp = await sharp(Buffer.from(veri.split(',')[1], 'base64')).resize(boyut).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toBuffer()
      await writeFile(new URL(`${ad}.webp`, klasor), webp)
      console.log(`OK · ${yol}/${ad}.webp · ${Math.round(webp.length / 1024)} KB`)
    }
  } finally {
    await tarayici.close()
    sunucu.kapat()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await cek(parseArgs({ options: { url: { type: 'string' } } }).values.url)
}

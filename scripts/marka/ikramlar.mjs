// İkram menüsünün küçük resimlerini masadaki 3D modellerin kendisinden çeker. Kullanım: pnpm marka:ikram [--url http://localhost:3000]
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { sunucuAc, tarayiciAc } from '../onizleme.mjs'

export const ikramGorseli = { klasor: 'public/treats', kenar: 256 }

async function cek(url) {
  const sunucu = await sunucuAc(url)
  const tarayici = await tarayiciAc()
  try {
    const klasor = new URL(`../../${ikramGorseli.klasor}/`, import.meta.url)
    await mkdir(klasor, { recursive: true })
    const sayfa = await tarayici.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 })
    const yanit = await sayfa.goto(sunucu.url + '/onizleme/ikram')
    if (!yanit?.ok()) throw new Error(`Önizleme ${yanit?.status()} döndürdü.`)
    await sayfa.waitForFunction(() => {
      const hepsi = [...document.querySelectorAll('[data-ikram]')]
      return hepsi.length > 0 && hepsi.every(oge => oge.dataset.hazir === 'true')
    }, undefined, { timeout: 60_000 })
    await sayfa.addStyleTag({ content: 'html,body,main{background:none!important}nextjs-portal{display:none}' })
    for (const oge of await sayfa.locator('[data-ikram]').all()) {
      const ad = await oge.getAttribute('data-ikram')
      const png = await oge.screenshot({ omitBackground: true })
      const webp = await sharp(png).resize(ikramGorseli.kenar, ikramGorseli.kenar).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toBuffer()
      await writeFile(new URL(`${ad}.webp`, klasor), webp)
      console.log(`OK · ${ikramGorseli.klasor}/${ad}.webp · ${Math.round(webp.length / 1024)} KB`)
    }
  } finally {
    await tarayici.close()
    sunucu.kapat()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await cek(parseArgs({ options: { url: { type: 'string' } } }).values.url)
}

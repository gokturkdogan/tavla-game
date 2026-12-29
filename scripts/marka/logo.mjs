// E-postadaki hareketli logoyu oyunun 3D zar ve pullarıyla kurulan sahneden çeker. Kullanım: pnpm marka:logo [--url http://localhost:3000]
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { sunucuAc, tarayiciAc } from '../onizleme.mjs'

/** `tur` kadar döner, sonra tam logoda durur. Posta açık kalınca hareket sonsuza kadar sürmez. */
export const logoGorseli = { yol: 'src/server/mail/logo.gif', en: 800, boy: 400, kare: 50, tur: 12 }

async function cek(url) {
  const { yol, en, boy, kare, tur } = logoGorseli
  const sunucu = await sunucuAc(url)
  const tarayici = await tarayiciAc()
  try {
    const sayfa = await tarayici.newPage()
    const yanit = await sayfa.goto(sunucu.url + '/onizleme/logo?an=0')
    if (!yanit?.ok()) throw new Error(`Önizleme ${yanit?.status()} döndürdü.`)
    await sayfa.waitForSelector('[data-hazir="true"]', { timeout: 60_000 })
    const sure = Number(await sayfa.locator('canvas').getAttribute('data-sure')) * 1000
    const kareler = []
    for (let an = 0; an < sure; an += kare) {
      const png = await sayfa.locator('canvas').evaluate((canvas, saniye) => {
        canvas.dispatchEvent(new CustomEvent('kare', { detail: saniye }))
        return canvas.toDataURL('image/png').split(',')[1]
      }, an / 1000)
      const ham = await sharp(Buffer.from(png, 'base64')).resize(en, boy, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer()
      // Duran sahne yeni kare açmaz, öncekinin süresini uzatır.
      const son = kareler.at(-1)
      if (son?.ham.equals(ham)) son.sure += kare
      else kareler.push({ ham, sure: kare })
    }
    const gif = await sharp(Buffer.concat(kareler.map(({ ham }) => ham)), { raw: { width: en, height: boy * kareler.length, channels: 3, pageHeight: boy } })
      .gif({ loop: tur, delay: kareler.map(({ sure }) => sure), colours: 128, effort: 10, dither: 0.3, interFrameMaxError: 10, interPaletteMaxError: 256 })
      .toBuffer()
    await writeFile(new URL('../../' + yol, import.meta.url), gif)
    console.log(`OK · ${yol} · ${kareler.length} kare · ${Math.round(gif.length / 1024)} KB`)
  } finally {
    await tarayici.close()
    sunucu.kapat()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await cek(parseArgs({ options: { url: { type: 'string' } } }).values.url)
}

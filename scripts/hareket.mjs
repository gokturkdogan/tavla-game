// Zar, pul, kırma ve toplama hareketini 8'er anlık kareyle .artifacts/ekran/ altında tek görüntüde toplar.
// pnpm shots:hareket [--boyut 390x844] [--url http://localhost:3000]
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { sayfaHazir, sunucuAc, tarayiciAc } from './onizleme.mjs'

const { values: secim } = parseArgs({ options: { boyut: { type: 'string', default: '390x844' }, url: { type: 'string' } } })
const [width, height] = secim.boyut.split('x').map(Number)
const KARE = 8

/** Hareketten önceki dokunuşlar, hareketi başlatan dokunuş ve toplam süresi. Sayı masadaki yer, metin düğmedir. */
const hareketler = [
  { ad: 'zar', sorgu: 'zar=52', once: [], son: 'Zar at', sure: 1200 },
  { ad: 'pul', sorgu: 'zar=61', once: ['Zar at', 24], son: 18, sure: 300 },
  { ad: 'kirma', sorgu: 'sahne=ikiyol&zar=31', once: ['Zar at', 13], son: 10, sure: 480 },
  { ad: 'toplama', sorgu: 'sahne=toplama&zar=65', once: ['Zar at', 6], son: 'offA', sure: 280 },
]

const cikis = fileURLToPath(new URL('../.artifacts/ekran/', import.meta.url))
await mkdir(cikis, { recursive: true })
const sunucu = await sunucuAc(secim.url)
const tarayici = await tarayiciAc()

async function serit({ sorgu, once, son, sure }) {
  const baglam = await tarayici.newContext({ viewport: { width, height }, deviceScaleFactor: 2, locale: 'tr-TR' })
  const sayfa = await baglam.newPage()
  // Saat elle ilerletilir, kareler her makinede aynı ana denk gelir.
  await sayfa.clock.install({ time: 0 })
  await sayfa.goto(`${sunucu.url}/onizleme/oyun?${sorgu}`)
  await sayfa.waitForSelector('[data-hazir="true"] canvas')
  await sayfaHazir(sayfa)
  const yap = async hedef => {
    if (/ /.test(hedef)) return sayfa.getByRole('button', { name: hedef, exact: true }).click()
    const { x, y } = await sayfa.evaluate(yer => window.masa.locate(yer), hedef)
    await sayfa.mouse.click(x, y)
  }
  await sayfa.clock.pauseAt(10_000)
  for (const adim of once) {
    await yap(adim)
    await sayfa.clock.runFor(2000)
  }
  await yap(son)
  const kareler = []
  for (let i = 0; i < KARE; i++) {
    await sayfa.clock.runFor(i === 0 ? 17 : Math.round(sure / (KARE - 1)))
    kareler.push(await sayfa.locator('canvas').screenshot())
  }
  await baglam.close()
  return kareler
}

try {
  const seritler = await Promise.all(hareketler.map(serit))
  // Masanın dışındaki boşluk atılır, yalnız orta bant kalır.
  const w = 480
  const h = 330
  const parcalar = await Promise.all(seritler.flat().map(async (input, i) => {
    const { data, info } = await sharp(input).resize({ width: w }).toBuffer({ resolveWithObject: true })
    const top = Math.max(0, Math.round((info.height - h) / 2 - info.height * 0.106))
    return { input: await sharp(data).extract({ left: 0, top, width: w, height: h }).toBuffer(), left: (i % 4) * (w + 6), top: Math.floor(i / 4) * (h + 6) }
  }))
  for (const [i, { ad }] of hareketler.entries()) {
    const yol = `${cikis}hareket-${ad}.png`
    const bu = parcalar.slice(i * KARE, (i + 1) * KARE).map(p => ({ ...p, top: p.top - i * 2 * (h + 6) }))
    await sharp({ create: { width: 4 * (w + 6), height: 2 * (h + 6), channels: 3, background: '#888' } }).composite(bu).png().toFile(yol)
    console.log(yol)
  }
} finally {
  await tarayici.close()
  sunucu.kapat()
}

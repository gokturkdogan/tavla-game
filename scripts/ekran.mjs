// Seçilen ekranları her boyut ve dilde çeker, etiketli tek karede birleştirir.
// pnpm shots [--yol /,/onizleme/marka] [--boyut 390x844,844x390] [--dil tr,ru] [--ad giris] [--tam] [--cift] [--bekle 2500] [--url http://localhost:3000]
// --cift · Yollar dillerle sırayla eşlenir. İki oyuncunun aynı andaki ekranı yan yana gelir:
// pnpm shots --cift --yol "/onizleme/mac?durum=pas&koltuk=A,/onizleme/mac?durum=pas&koltuk=B"
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { sayfaHazir, sunucuAc, tarayiciAc } from './onizleme.mjs'

const kok = fileURLToPath(new URL('../', import.meta.url))
/** Aynı anda açılan sayfa sayısı. */
const ESZAMANLI = 4
const DILLER = { tr: 'tr-TR', ru: 'ru-RU' }

const { values } = parseArgs({
  options: {
    yol: { type: 'string', default: '/' },
    boyut: { type: 'string', default: '360x800,390x844,844x390,1280x800' },
    dil: { type: 'string', default: 'tr,ru' },
    ad: { type: 'string', default: 'ekran' },
    tam: { type: 'boolean', default: false },
    cift: { type: 'boolean', default: false },
    /** Sayfa hazır olduktan sonra geçen ms. Tanıtım gibi kendiliğinden biten anlardan sonrası için. */
    bekle: { type: 'string', default: '0' },
    url: { type: 'string' },
  },
})
const parcala = metin => metin.split(',').map(x => x.trim()).filter(Boolean)
const boyutlar = parcala(values.boyut).map(metin => {
  const [, width, height] = /^(\d{2,4})x(\d{2,4})$/.exec(metin) ?? dur('Boyut 390x844 biçiminde olmalı: ' + metin)
  return { width: Number(width), height: Number(height) }
})
const diller = parcala(values.dil)
diller.forEach(dil => { if (!DILLER[dil]) dur('Dil tr veya ru olmalı: ' + dil) })
if (!/^[a-z0-9-]+$/.test(values.ad)) dur('Ad yalnız küçük harf, rakam ve tire içerebilir.')

function dur(mesaj) {
  console.error('HATA · ' + mesaj)
  process.exit(2)
}

const sunucu = await sunucuAc(values.url)
let tarayici
try {
  tarayici = await tarayiciAc()
  const yollar = parcala(values.yol)
  const isler = values.cift
    ? boyutlar.flatMap(boyut => yollar.map((yol, sira) => ({ yol, dil: diller[sira % diller.length], boyut })))
    : yollar.flatMap(yol => diller.flatMap(dil => boyutlar.map(boyut => ({ yol, dil, boyut }))))
  const kareler = []
  const cek = async ({ yol, dil, boyut }, sira) => {
    const baglam = await tarayici.newContext({ locale: DILLER[dil], viewport: boyut, reducedMotion: 'reduce' })
    const sayfa = await baglam.newPage()
    const yanit = await sayfa.goto(sunucu.url + yol, { waitUntil: 'networkidle' })
    if (!yanit?.ok()) throw new Error(`${yol} ${yanit?.status()} döndürdü.`)
    await sayfaHazir(sayfa)
    await sayfa.waitForTimeout(Number(values.bekle))
    const tasma = await sayfa.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    const etiket = `${yol} · ${dil} · ${boyut.width}×${boyut.height}${tasma > 0 ? ` · ${tasma} px yatay taşma` : ''}`
    if (tasma > 0) console.log('UYARI · ' + etiket)
    kareler[sira] = { etiket, veri: (await sayfa.screenshot({ fullPage: values.tam })).toString('base64') }
    await baglam.close()
  }
  const kuyruk = isler.entries()
  await Promise.all(Array.from({ length: ESZAMANLI }, async () => {
    for (const [sira, is] of kuyruk) await cek(is, sira)
  }))
  const genislik = Math.max(1720, ...boyutlar.map(b => b.width + 48))
  const sayfa = await tarayici.newPage({ viewport: { width: genislik, height: 800 } })
  await sayfa.setContent(`<style>
    body{margin:0;padding:24px;display:flex;flex-wrap:wrap;align-items:flex-start;gap:24px;background:#fff;font:600 16px system-ui}
    figure{margin:0}figcaption{padding:0 0 6px}img{display:block;outline:1px solid #999}</style>` +
    kareler.map(k => `<figure><figcaption>${k.etiket}</figcaption><img src="data:image/png;base64,${k.veri}"></figure>`).join(''))
  await sayfa.waitForFunction(() => [...document.images].every(img => img.complete))
  const hedef = '.artifacts/ekran/' + values.ad + '.png'
  await mkdir(kok + '.artifacts/ekran', { recursive: true })
  await writeFile(kok + hedef, await sayfa.screenshot({ fullPage: true }))
  console.log(`OK · ${kareler.length} kare · ${hedef}`)
} catch (e) {
  console.error('HATA · ' + e.message)
  process.exitCode = 1
} finally {
  await tarayici?.close()
  sunucu.kapat()
}

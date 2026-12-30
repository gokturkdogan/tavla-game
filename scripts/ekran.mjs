// Seçilen ekranları her boyut ve dilde çeker, etiketli tek karede birleştirir. Yeni Playwright betiği yazmak yerine bunu kullan.
// pnpm shots [--yol /,/onizleme/marka] [--boyut 390x844,844x390] [--dil tr,ru] [--ad giris] [--tam] [--cift] [--bekle 2500] [--url http://localhost:3000]
// --cift · Yollar dillerle sırayla eşlenir. İki oyuncunun aynı andaki ekranı yan yana gelir:
// pnpm shots --cift --yol "/onizleme/mac?durum=pas&koltuk=A,/onizleme/mac?durum=pas&koltuk=B"
// --adim "tikla:Ayarlar|Настройки; bekle:300" · Çekimden önce sırayla uygulanır. | iki dildeki adı ayırır.
//   tikla:<ad> veya tikla:css=<seçici> · yaz:<etiket>=<metin> · bas:<tuş> · kaydir:<px> · bekle:<ms> · masa:<hane> · surukle:x,y>x,y
// --anlar 0,150,300 · Son adımdan sonraki anlar. Saat ve CSS animasyonu elle ilerletilir, kareler her koşuda aynı ana düşer.
// --hareketli · Azaltılmış hareket kapalı. --motor webkit · Safari motoru. --sahte dosya.json · {"**/api/x": yanıt} ile istekleri karşılar.
// --olc "header,css=.kart" · Öğelerin yeri ve boyutu metin olarak. --denetle · Kesik metin, 44 px altı düğme, ekran dışı düğme.
// --resimsiz · Yalnız metin sonuç, görüntü yazılmaz.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { adimlariOku, adimYap } from './ekran-adim.mjs'
import { denetle, olc } from './ekran-olcum.mjs'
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
    adim: { type: 'string', default: '' },
    anlar: { type: 'string' },
    hareketli: { type: 'boolean', default: false },
    motor: { type: 'string', default: 'chromium' },
    sahte: { type: 'string' },
    olc: { type: 'string' },
    denetle: { type: 'boolean', default: false },
    resimsiz: { type: 'boolean', default: false },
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
if (!['chromium', 'webkit'].includes(values.motor)) dur('Motor chromium veya webkit olmalı: ' + values.motor)
const anlar = values.anlar === undefined ? undefined : parcala(values.anlar).map(Number)
if (anlar?.some((an, i) => !Number.isInteger(an) || an < (anlar[i - 1] ?? 0))) dur('Anlar artan tam sayı olmalı: ' + values.anlar)
let adimlar
try { adimlar = adimlariOku(values.adim) } catch (e) { dur(e.message) }
const sahte = values.sahte ? Object.entries(JSON.parse(await readFile(values.sahte, 'utf8'))) : []

function dur(mesaj) {
  console.error('HATA · ' + mesaj)
  process.exit(2)
}

const sunucu = await sunucuAc(values.url)
let tarayici
try {
  tarayici = await tarayiciAc(values.motor)
  const yollar = parcala(values.yol)
  const isler = values.cift
    ? boyutlar.flatMap(boyut => yollar.map((yol, sira) => ({ yol, dil: diller[sira % diller.length], boyut })))
    : yollar.flatMap(yol => diller.flatMap(dil => boyutlar.map(boyut => ({ yol, dil, boyut }))))
  const kareler = []
  const cek = async ({ yol, dil, boyut }, sira) => {
    const hareketli = values.hareketli || anlar !== undefined
    const baglam = await tarayici.newContext({ locale: DILLER[dil], viewport: boyut, reducedMotion: hareketli ? 'no-preference' : 'reduce' })
    const sayfa = await baglam.newPage()
    const etiket = `${yol} · ${dil} · ${boyut.width}×${boyut.height}`
    // Aynı hata her karede yinelenmesin diye sayfa başına bir kez yazılır.
    const hatalar = new Set()
    sayfa.on('console', m => { if (m.type() === 'error') hatalar.add(m.text().slice(0, 200)) })
    sayfa.on('pageerror', e => hatalar.add(e.message.slice(0, 200)))
    for (const [desen, json] of sahte) await sayfa.route(desen, istek => istek.fulfill({ json }))
    if (anlar) await sayfa.clock.install({ time: 0 })
    const yanit = await sayfa.goto(sunucu.url + yol, { waitUntil: 'networkidle' })
    if (!yanit?.ok()) throw new Error(`${yol} ${yanit?.status()} döndürdü.`)
    await sayfaHazir(sayfa)
    if (anlar) await sayfa.clock.runFor(Number(values.bekle))
    else await sayfa.waitForTimeout(Number(values.bekle))
    if (anlar) await sayfa.clock.pauseAt(await sayfa.evaluate(() => Date.now()) + 1000)
    for (const adim of adimlar) await adimYap(sayfa, adim, anlar !== undefined)
    const cekilen = []
    const kaydet = async ek => {
      if (!values.resimsiz) cekilen.push({ etiket: etiket + ek, veri: (await sayfa.screenshot({ fullPage: values.tam })).toString('base64') })
    }
    const tasma = await sayfa.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    if (tasma > 0) console.log(`UYARI · ${etiket} · ${tasma} px yatay taşma`)
    if (anlar) {
      let gecen = 0
      for (const an of anlar) {
        await sayfa.clock.runFor(an - gecen)
        gecen = an
        await sayfa.evaluate(ms => document.getAnimations().forEach(a => { a.pause(); a.currentTime = ms }), an)
        await kaydet(` · ${an} ms`)
      }
    } else await kaydet(tasma > 0 ? ` · ${tasma} px yatay taşma` : '')
    if (values.olc) for (const satir of await olc(sayfa, parcala(values.olc))) console.log(`${etiket} · ${satir}`)
    if (values.denetle) for (const satir of await denetle(sayfa)) console.log(`UYARI · ${etiket} · ${satir}`)
    for (const hata of hatalar) console.log(`KONSOL · ${etiket} · ${hata}`)
    kareler[sira] = cekilen
    await baglam.close()
  }
  const kuyruk = isler.entries()
  await Promise.all(Array.from({ length: ESZAMANLI }, async () => {
    for (const [sira, is] of kuyruk) await cek(is, sira)
  }))
  if (values.resimsiz) {
    console.log(`OK · ${isler.length} ekran · görüntü yok`)
  } else {
    const genislik = Math.max(1720, ...boyutlar.map(b => b.width + 48))
    const sayfa = await tarayici.newPage({ viewport: { width: genislik, height: 800 } })
    await sayfa.setContent(`<style>
      body{margin:0;padding:24px;display:flex;flex-wrap:wrap;align-items:flex-start;gap:24px;background:#fff;font:600 16px system-ui}
      figure{margin:0}figcaption{padding:0 0 6px}img{display:block;outline:1px solid #999}</style>` +
      kareler.flat().map(k => `<figure><figcaption>${k.etiket}</figcaption><img src="data:image/png;base64,${k.veri}"></figure>`).join(''))
    await sayfa.waitForFunction(() => [...document.images].every(img => img.complete))
    const hedef = '.artifacts/ekran/' + values.ad + '.png'
    await mkdir(kok + '.artifacts/ekran', { recursive: true })
    await writeFile(kok + hedef, await sayfa.screenshot({ fullPage: true }))
    console.log(`OK · ${kareler.flat().length} kare · ${hedef}`)
  }
} catch (e) {
  console.error('HATA · ' + e.message.split('\n').slice(0, 6).join('\n'))
  process.exitCode = 1
} finally {
  await tarayici?.close()
  sunucu.kapat()
}

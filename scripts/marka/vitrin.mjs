// README'nin hareketli görsellerini gerçek 3D sahneden çeker. Kullanım: pnpm marka:vitrin [afis ikram tahta pul zar] [--url http://localhost:3000]
import { parseArgs } from 'node:util'
import { sayfaHazir, sunucuAc, tarayiciAc } from '../onizleme.mjs'
import { ilerlet, isikliGecis, karistir, KARE_HIZI, kareAl, klipYaz, saatKur } from './film.mjs'

const kare = sn => Math.round(sn * KARE_HIZI)

// Afiş: tek bir maç sürerken masanın görünüşü ışıklı bir geçişle değişir.
const afis = { yol: 'docs/media/hero.webp', width: 1200, height: 480 }
/** Bir görünüşün süresi, geçiş ve atıştan sonra pulun beklediği süre, saniye. */
const SURE = { gorunus: 2.6, gecis: 0.72, atis: 0.3, hamle: 1.42 }
const dizilis = haneler => ({ points: Array.from({ length: 24 }, (_, i) => haneler[i + 1] ?? 0), bar: { A: 0, B: 0 }, off: { A: 0, B: 0 } })
/** Oynanan yarım maç. Her satır bir tur: atılan zar ve tahtanın adım adım hâli. */
const turlar = [
  { oyuncu: 'A', zar: [3, 1], yol: [
    { 24: 2, 13: 5, 8: 3, 6: 5, 1: -2, 12: -5, 17: -3, 19: -5 },
    { 24: 2, 13: 5, 8: 2, 6: 5, 5: 1, 1: -2, 12: -5, 17: -3, 19: -5 },
    { 24: 2, 13: 5, 8: 2, 6: 4, 5: 2, 1: -2, 12: -5, 17: -3, 19: -5 },
  ] },
  { oyuncu: 'B', zar: [6, 5], yol: [
    { 24: 2, 13: 5, 8: 2, 6: 4, 5: 2, 7: -1, 1: -1, 12: -5, 17: -3, 19: -5 },
    { 24: 2, 13: 5, 8: 2, 6: 4, 5: 2, 1: -1, 12: -6, 17: -3, 19: -5 },
  ] },
  { oyuncu: 'A', zar: [6, 5], yol: [
    { 24: 1, 18: 1, 13: 5, 8: 2, 6: 4, 5: 2, 1: -1, 12: -6, 17: -3, 19: -5 },
    { 24: 1, 13: 6, 8: 2, 6: 4, 5: 2, 1: -1, 12: -6, 17: -3, 19: -5 },
  ] },
  { oyuncu: 'B', zar: [6, 4], yol: [
    { 24: 1, 13: 6, 8: 2, 6: 4, 5: 2, 1: -1, 12: -5, 18: -1, 17: -3, 19: -5 },
    { 24: 1, 13: 6, 8: 2, 6: 4, 5: 2, 1: -1, 12: -4, 18: -1, 16: -1, 17: -3, 19: -5 },
  ] },
].map(tur => ({ ...tur, yol: tur.yol.map(dizilis) }))
const gorunusler = [
  { takim: { checkers: null, dice: null, board: null }, zemin: ['#1d4c4e', '#102e30', '#081a1c'], yazi: ['#fff6e0', '#caa76a'], isik: '#ffe2a6' },
  { takim: { checkers: 'pul-neon', dice: 'zar-neon', board: 'tahta-neon' }, zemin: ['#34206b', '#170f38', '#090616'], yazi: ['#8ff5ff', '#ff5fd2'], isik: '#5fe9ff' },
  { takim: { checkers: 'pul-ejder', dice: 'zar-alev', board: 'tahta-ejder' }, zemin: ['#5c1c14', '#2a0d0d', '#100505'], yazi: ['#ffe39a', '#ff6a2b'], isik: '#ff8a3c' },
  { takim: { checkers: 'pul-yildiz', dice: 'zar-galaksi', board: 'tahta-uzay' }, zemin: ['#1f3b86', '#0e1a45', '#050918'], yazi: ['#ffffff', '#9db8ff'], isik: '#a9c4ff' },
]
const afisStili = `
  .afis { position: fixed; inset: 0; pointer-events: none; z-index: -1; background: radial-gradient(90% 130% at 66% 40%, var(--z0), var(--z1) 48%, var(--z2)); }
  .imza { position: fixed; z-index: 5; left: 68px; top: 50%; transform: translateY(-50%); pointer-events: none; }
  .imza b { display: block; margin-left: -6px; font: 600 168px/0.86 var(--font-heading); letter-spacing: -0.03em; padding-bottom: 0.1em;
    background: linear-gradient(105deg, var(--y0) 30%, var(--y1)); background-clip: text; color: transparent; filter: drop-shadow(0 0 26px color-mix(in srgb, var(--y1) 45%, transparent)); }
  .imza p { margin: 18px 0 0; font: 500 23px/1.35 var(--font-body); color: #f4e9d1; }
  .imza small { display: block; margin-top: 26px; font: 600 12.5px/1 var(--font-body); letter-spacing: 0.17em; text-transform: uppercase; color: var(--y1); }
  .imza small i { font-style: normal; color: #f4e9d1; opacity: 0.72; }
`

async function afisCek(tarayici, url) {
  const cek = async (gorunus, sira) => {
    const sayfa = await tarayici.newPage({ viewport: { width: afis.width, height: afis.height }, deviceScaleFactor: 2 })
    await saatKur(sayfa)
    await sayfa.goto(url + '/onizleme/masa?kare')
    await sayfaHazir(sayfa)
    await sayfa.addStyleTag({ content: afisStili })
    const { oyuncu, zar, yol } = turlar[sira]
    await sayfa.evaluate(([{ takim, zemin, yazi }, once, { width, height }]) => {
      const kok = document.documentElement
      zemin.forEach((renk, i) => kok.style.setProperty('--z' + i, renk))
      yazi.forEach((renk, i) => kok.style.setProperty('--y' + i, renk))
      document.body.insertAdjacentHTML('beforeend', '<div class="afis"></div><div class="imza"><b>Tavla</b><p>3D backgammon<br>for two phones</p><small><i>Developed by</i> Göktürk Doğan</small></div>')
      const ikram = (seat, slot, item, no) => ({ seat, slot, item, gift: false, no })
      window.masa.setSets({ A: takim, B: takim })
      window.masa.setFrame({ width, height, insets: { top: 8, right: 26, bottom: 14, left: 440 } }, 'capraz')
      window.masa.setTreats([
        ikram('A', 0, 'cay', 1), ikram('A', 1, 'baklava', 2), ikram('A', 3, 'nargile-elma', 3),
        ikram('B', 0, 'kahve', 4), ikram('B', 1, 'limonata', 5), ikram('B', 3, 'nargile-uzum', 6),
      ], 'A', false)
      window.saat.dur()
      window.masa.setPath([once], 'A', undefined, true)
    }, [gorunus, sira ? turlar[sira - 1].yol.at(-1) : yol[0], afis])
    // Duman çekimden önce tüter, ilk karede boş nargile görünmez.
    for (let i = 0; i < 60; i++) await sayfa.evaluate(() => window.saat.ilerle(50))
    const kareler = []
    for (let i = 0; i < kare(SURE.gorunus + SURE.gecis); i++) {
      if (i === kare(SURE.atis)) await sayfa.evaluate(roll => window.masa.setRoll(roll, true), { id: sira + 1, dice: zar, colors: [oyuncu, oyuncu] })
      if (i === kare(SURE.atis + SURE.hamle)) await sayfa.evaluate(yol => window.masa.setPath(yol, 'A'), [sira ? turlar[sira - 1].yol.at(-1) : yol[0], ...yol])
      kareler.push(await kareAl(sayfa, afis))
    }
    await sayfa.close()
    return kareler
  }
  const klipler = await Promise.all(gorunusler.map(cek))
  const [sure, gecis] = [kare(SURE.gorunus), kare(SURE.gecis)]
  // Her klibin başı bir öncekinin sonuyla aynı anda oynar, geçiş ikisini birleştirir. İlk kare geçişin dışında başlar.
  const kareler = klipler.flatMap((klip, sira) => {
    const sonraki = (sira + 1) % klipler.length
    return [
      ...klip.slice(gecis, sure),
      ...klip.slice(sure).map((eski, i) => isikliGecis(eski, klipler[sonraki][i], (i + 1) / gecis, afis, gorunusler[sonraki].isik)),
    ]
  })
  await klipYaz(afis.yol, kareler, afis)
}

// Raflar: dükkân kutusundaki canlı gösteriler yan yana. Bütün kutular birlikte çekilir, sonra her kutu kendi kadar geciktirilir.
const ARALIK = 12
const raflar = {
  tahta: { yol: 'docs/media/boards.webp', canli: 'board', sutun: 4, kutu: { width: 288, height: 214 }, kareler: 100, gecikme: 8, ilk: 0, olcek: 0.8, yazim: { quality: 55, hiz: 20 } },
  pul: { yol: 'docs/media/checkers.webp', canli: 'checkers', sutun: 2, kutu: { width: 288, height: 176 }, kareler: 96, gecikme: 7, ilk: 30 },
  zar: { yol: 'docs/media/dice.webp', canli: 'dice', sutun: 2, kutu: { width: 288, height: 176 }, kareler: 70, gecikme: 6, ilk: 24 },
}
const TAHTA_TURU_MS = 2600

async function rafCek(tarayici, url, { yol, canli, sutun, kutu, kareler: sayi, gecikme, ilk, olcek = 1, yazim }) {
  const adet = 8
  const boy = { width: sutun * (kutu.width + ARALIK) + ARALIK, height: adet / sutun * (kutu.height + ARALIK) + ARALIK }
  const sayfa = await tarayici.newPage({ viewport: boy, deviceScaleFactor: 2 })
  await saatKur(sayfa)
  await sayfa.goto(url + '/onizleme/takim?canli=' + canli)
  await sayfaHazir(sayfa)
  await sayfa.addStyleTag({ content: `html,body{background:#0a1c1e!important}main{display:grid!important;grid-template-columns:repeat(${sutun},${kutu.width}px);gap:${ARALIK}px;padding:${ARALIK}px}main canvas{width:${kutu.width}px!important;height:${kutu.height}px!important;border-radius:16px}` })
  await sayfa.waitForTimeout(500)
  await sayfa.evaluate(canli => {
    window.saat.dur()
    // Her zar kutusu başka bir sonuç gösterir.
    window.vitrin.forEach((gosteri, i) => { for (let n = 0; n <= (canli === 'dice' ? i % 6 : 0); n++) gosteri.play() })
    window.saat.ilerle(0)
  }, canli)
  const cikti = { width: Math.round(boy.width * olcek), height: Math.round(boy.height * olcek) }
  const cekim = []
  let gecen = 0
  for (let i = 0; i < sayi; i++) {
    if (canli === 'board') {
      // Kamera gider ve aynı yoldan döner, uçlarda yavaşlar. Gösterinin kendi yavaşlaması geri alınır.
      const yer = 0.04 + 0.95 * (1 - Math.cos(2 * Math.PI * i / sayi)) / 2
      const hedef = (1 - Math.cbrt(1 - yer)) * TAHTA_TURU_MS
      await sayfa.evaluate(ms => window.saat.ilerle(ms), hedef - gecen)
      gecen = hedef
      cekim.push(await kareAl(sayfa, cikti, { ilerle: false }))
    } else cekim.push(await kareAl(sayfa, cikti))
  }
  await sayfa.close()
  // Gösteri başa sardığı için her kutu istenen kareden başlayabilir.
  const kareler = cekim.map((kare, no) => {
    const sonuc = Buffer.from(kare)
    for (let i = 0; i < adet; i++) {
      const [x, y] = [i % sutun, Math.floor(i / sutun)]
      const kaynak = cekim[(ilk + no - (x + y) * gecikme + sayi * 9) % sayi]
      const kenar = (sira, boyut) => Math.round((sira * (boyut + ARALIK) + ARALIK / 2) * olcek)
      for (let satir = kenar(y, kutu.height); satir < kenar(y + 1, kutu.height); satir++) {
        kaynak.copy(sonuc, (satir * cikti.width + kenar(x, kutu.width)) * 3, (satir * cikti.width + kenar(x, kutu.width)) * 3, (satir * cikti.width + kenar(x + 1, kutu.width)) * 3)
      }
    }
    return sonuc
  })
  await klipYaz(yol, kareler, cikti, yazim)
}

// İkram şeridi: masanın önüne sırayla inen ikramlar. Yeni gelen aynı yerdekini kaldırır, bu yüzden dizi başa sarınca iz kalmaz.
const serit = { yol: 'docs/media/treats.webp', width: 1200, height: 420, ust: 1066, pencere: 1700 }
const IKRAM_ARASI = 11
const ikramlar = [
  ['cay', 0], ['baklava', 1], ['nargile-elma', 3], ['karpuz', 2], ['kahve', 0], ['kunefe', 1], ['nargile-uzum', 3], ['semaver', 2],
  ['limonata', 0], ['simit', 1], ['nargile-gul', 3], ['dondurma', 2], ['salep', 0], ['pasta', 1], ['nargile-nane', 3], ['midye', 2],
]

async function ikramCek(tarayici, url) {
  const sayfa = await tarayici.newPage({ viewport: { width: serit.width, height: serit.pencere }, deviceScaleFactor: 1.5 })
  await saatKur(sayfa)
  await sayfa.goto(url + '/onizleme/masa?kare')
  await sayfaHazir(sayfa)
  await sayfa.evaluate(({ width, pencere }) => {
    window.masa.setFrame({ width, height: pencere, insets: { top: 20, right: 40, bottom: 30, left: 40 } }, 'capraz')
    window.saat.dur()
  }, serit)
  const karsi = ['cay', 'baklava', 'karpuz', 'nargile-elma'].map((item, slot) => ({ seat: 'B', slot, item, gift: false, no: 100 + slot }))
  const yerler = new Map()
  const koy = async (no, inis) => {
    const [item, slot] = ikramlar[no % ikramlar.length]
    yerler.set(slot, { seat: 'A', slot, item, gift: false, no: no + 1 })
    await sayfa.evaluate(([ikramlar, inis]) => window.masa.setTreats(ikramlar, 'A', inis), [[...karsi, ...yerler.values()], inis])
  }
  await sayfa.evaluate(karsi => window.masa.setTreats(karsi, 'A', false), karsi)
  // Kayıttan önce turun ikinci yarısı iner, ilk kare turun ortasında gibidir.
  for (let no = ikramlar.length / 2; no < ikramlar.length; no++) {
    await koy(no, true)
    for (let i = 0; i < IKRAM_ARASI; i++) await ilerlet(sayfa)
  }
  const [son, yumusama] = [ikramlar.length * IKRAM_ARASI, 8]
  const kareler = []
  for (let i = 0; i < son + yumusama; i++) {
    if (i % IKRAM_ARASI === 0) await koy(ikramlar.length + i / IKRAM_ARASI, true)
    kareler.push(await kareAl(sayfa, serit, { kirp: { x: 0, y: serit.ust, width: serit.width, height: serit.height } }))
  }
  await sayfa.close()
  // Duman başta ve sonda farklıdır, ilk kareler turun devamıyla karıştırılır.
  for (let i = 0; i < yumusama; i++) kareler[i] = karistir(kareler[son + i], kareler[i], (i + 1) / (yumusama + 1))
  await klipYaz(serit.yol, kareler.slice(0, son), serit)
}

const parcalar = { afis: afisCek, ikram: ikramCek, ...Object.fromEntries(Object.entries(raflar).map(([ad, raf]) => [ad, (tarayici, url) => rafCek(tarayici, url, raf)])) }
const { values, positionals } = parseArgs({ options: { url: { type: 'string' } }, allowPositionals: true })
const istenen = positionals.length ? positionals : Object.keys(parcalar)
const sunucu = await sunucuAc(values.url)
const tarayici = await tarayiciAc()
try {
  for (const ad of istenen) {
    if (!parcalar[ad]) throw new Error(`Bilinmeyen klip: ${ad}. Olanlar: ${Object.keys(parcalar).join(', ')}`)
    await parcalar[ad](tarayici, sunucu.url)
  }
} finally {
  await tarayici.close()
  sunucu.kapat()
}

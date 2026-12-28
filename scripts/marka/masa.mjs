// Giriş ve lobideki masa görseli. Açılış dizilişi basit bir perspektif kamerayla izdüşürülür.
// Faz 05'te aynı dosyanın yerini gerçek 3D sahneden alınan kare alacak.
import { brand } from '../../src/brand.ts'

const { pirinc, kiremit } = brand.colors
/** Yatay ve masaüstü ekranda çapraz, dikey telefonda genişliği dolduran daha dik bakış. */
export const masaGorunumleri = {
  'public/brand/masa-yatay.webp': { width: 1280, height: 1000, sapma: -14, yukseklik: 58 },
  'public/brand/masa-dikey.webp': { width: 1200, height: 1080, sapma: -7, yukseklik: 68 },
}

const { sin, cos, PI } = Math
const UZAKLIK = 95
const PAY = 34

// Ölçüler hane genişliğinin yarısı cinsindendir. Orijin tablanın ortası, z yukarıdır.
const HANE = 2
const KOPRU = 1.9
const ICX = 6 * HANE + KOPRU / 2 + 0.25
const ICY = 11.6
const CERCEVE = 1.5
const DUVAR = 0.85
const TABAN = -1.1
const DISX = ICX + CERCEVE
const DISY = ICY + CERCEVE
const PUL = { r: 0.94, h: 0.5 }

const n = v => +v.toFixed(2)
/** Çizilen görünümün kamerası. `masaSvg` her çağrıda kurar. */
let sapma, yukseklik, kadraj
function kamera(x, y, z) {
  const X = x * cos(sapma) - y * sin(sapma)
  const Y = x * sin(sapma) + y * cos(sapma)
  const uzak = UZAKLIK + Y * cos(yukseklik) - z * sin(yukseklik)
  return [X / uzak, -(Y * sin(yukseklik) + z * cos(yukseklik)) / uzak]
}
/** Kasanın sekiz köşesi kenar payıyla kareye sığacak ölçek ve kaydırma. */
function kadrajla({ width, height }) {
  const koseler = [-DISX, DISX].flatMap(x => [-DISY, DISY].flatMap(y => [TABAN, DUVAR].map(z => kamera(x, y, z))))
  const [sol, sag] = [Math.min(...koseler.map(k => k[0])), Math.max(...koseler.map(k => k[0]))]
  const [ust, alt] = [Math.min(...koseler.map(k => k[1])), Math.max(...koseler.map(k => k[1]))]
  const olcek = Math.min((width - 2 * PAY) / (sag - sol), (height - 2 * PAY) / (alt - ust))
  return { olcek, x: width / 2 - olcek * (sol + sag) / 2, y: height / 2 - olcek * (ust + alt) / 2 }
}
/** Tabla üstündeki noktayı görüntü pikseline çevirir. */
function iz(x, y, z = 0) {
  const [u, v] = kamera(x, y, z)
  return [n(kadraj.x + u * kadraj.olcek), n(kadraj.y + v * kadraj.olcek)]
}
const yol = noktalar => 'M' + noktalar.map(p => iz(...p).join(' ')).join('L') + 'Z'
const kutu = (x1, y1, x2, y2, z = 0) => [[x1, y1, z], [x2, y1, z], [x2, y2, z], [x1, y2, z]]
const daire = (x, y, r, z = 0) =>
  yol(Array.from({ length: 48 }, (_, i) => [x + r * cos(i * PI / 24), y + r * sin(i * PI / 24), z]))
const dolu = (d, fill, ek = '') => `<path d="${d}" fill="${fill}" ${ek}/>`
const cizgi = (d, renk, w, ek = '') => `<path d="${d}" fill="none" stroke="${renk}" stroke-width="${w}" stroke-linejoin="round" ${ek}/>`

/** Tekrarlanabilir sayı üreteci, ahşap damarı her üretimde aynı çıkar. */
let tohum = 7
const rasgele = () => ((tohum = (tohum * 16807) % 2147483647) / 2147483647)

let kesim = 0
/** Damarı parçanın uzun kenarı boyunca akan ahşap yüzey. */
function ahsap([x1, y1, x2, y2], z, fill = 'url(#ahsap)') {
  const d = yol(kutu(x1, y1, x2, y2, z))
  const yatay = Math.abs(x2 - x1) > Math.abs(y2 - y1)
  const [bas, son, kenar, en] = yatay ? [x1, x2, y1, y2 - y1] : [y1, y2, x1, x2 - x1]
  const damarlar = Array.from({ length: 16 }, () => {
    const yer = kenar + en * rasgele()
    const faz = rasgele() * 6
    const noktalar = Array.from({ length: 40 }, (_, i) => {
      const t = bas + (son - bas) * i / 39
      const v = yer + 0.1 * sin(t * 0.55 + faz) + 0.04 * sin(t * 1.7 + faz * 2)
      return iz(...(yatay ? [t, v, z] : [v, t, z])).join(' ')
    })
    const acik = rasgele() > 0.6
    return `<path d="M${noktalar.join('L')}" fill="none" stroke="${acik ? '#B07A52' : '#1C0D08'}" stroke-opacity="${n(0.15 + rasgele() * 0.2)}" stroke-width="${n(1 + rasgele() * 2)}"/>`
  })
  const id = 'a' + ++kesim
  return `<clipPath id="${id}"><path d="${d}"/></clipPath>${dolu(d, fill)}<g clip-path="url(#${id})">${damarlar.join('')}</g>`
}

function cerceve() {
  const [X, Y] = [DISX, DISY]
  const yanlar =
    dolu(yol([[X, -Y, TABAN], [X, Y, TABAN], [X, Y, DUVAR], [X, -Y, DUVAR]]), '#1F0F09') +
    dolu(yol([[-X, -Y, TABAN], [X, -Y, TABAN], [X, -Y, DUVAR], [-X, -Y, DUVAR]]), 'url(#yan)')
  // Gönye köşeler: üst ve alt çıta yatay, yan çıtalar dikey damarlıdır.
  const gonye = noktalar => {
    const id = 'g' + ++kesim
    return ic => `<clipPath id="${id}"><path d="${yol(noktalar.map(([x, y]) => [x, y, DUVAR]))}"/></clipPath><g clip-path="url(#${id})">${ic}</g>`
  }
  const ust =
    gonye([[-X, Y], [X, Y], [ICX, ICY], [-ICX, ICY]])(ahsap([-X, ICY, X, Y], DUVAR)) +
    gonye([[-X, -Y], [X, -Y], [ICX, -ICY], [-ICX, -ICY]])(ahsap([-X, -Y, X, -ICY], DUVAR)) +
    gonye([[-X, -Y], [-X, Y], [-ICX, ICY], [-ICX, -ICY]])(ahsap([-X, -Y, -ICX, Y], DUVAR)) +
    gonye([[X, -Y], [X, Y], [ICX, ICY], [ICX, -ICY]])(ahsap([ICX, -Y, X, Y], DUVAR))
  const sinir = (pay, renk, w, op) => cizgi(yol(kutu(-ICX - pay, -ICY - pay, ICX + pay, ICY + pay, DUVAR)), renk, w, `stroke-opacity="${op}"`)
  return yanlar + ust + sinir(CERCEVE * 0.52, pirinc, 3.4, 0.95) + sinir(CERCEVE * 0.94, '#D9A376', 1.6, 0.4) + sinir(0.05, '#E0AE82', 1.8, 0.5)
}

function icDuvarlar() {
  const [X, Y] = [ICX, ICY]
  return dolu(yol([[-X, Y, 0], [X, Y, 0], [X, Y, DUVAR], [-X, Y, DUVAR]]), '#2A150D') +
    dolu(yol([[-X, -Y, 0], [-X, Y, 0], [-X, Y, DUVAR], [-X, -Y, DUVAR]]), '#1C0D08')
}

function kopru() {
  const k = KOPRU / 2
  const mentese = y => dolu(yol(kutu(-0.42, y - 0.75, 0.42, y + 0.75, DUVAR)), 'url(#pirinc)', 'stroke="#5A3F1C" stroke-width="1"') +
    [-0.45, 0.45].map(s => dolu(daire(0, y + s, 0.11, DUVAR), '#5A3F1C')).join('')
  return dolu(yol([[k, -ICY, 0], [k, ICY, 0], [k, ICY, DUVAR], [k, -ICY, DUVAR]]), '#22110A') +
    ahsap([-k, -ICY, k, ICY], DUVAR) +
    cizgi('M' + iz(0, -ICY, DUVAR).join(' ') + 'L' + iz(0, ICY, DUVAR).join(' '), '#160A06', 2.4) +
    mentese(7.6) + mentese(-7.6)
}

/** 1–24 numaralı hanenin orta x değeri ve tabana göre yönü. 1. hane oyuncunun yakın sağındadır. */
function hane(no) {
  const sira = no <= 12 ? 12 - no : no - 13
  const x = (sira - 5.5) * HANE + (sira < 6 ? -1 : 1) * KOPRU / 2
  return { x, yon: no <= 12 ? 1 : -1 }
}

function ucgenler() {
  return Array.from({ length: 24 }, (_, i) => {
    const { x, yon } = hane(i + 1)
    const y = -yon * (ICY - 0.12)
    const ucgen = pay => yol([[x - 0.9 + pay, y + yon * pay * 0.5], [x + 0.9 - pay, y + yon * pay * 0.5], [x, y + yon * (9.4 - pay * 7)]])
    const acik = i % 2 === 1
    return dolu(ucgen(0), acik ? '#CDB788' : kiremit) +
      cizgi(ucgen(0), pirinc, 1.8, 'stroke-opacity=".9"') +
      cizgi(ucgen(0.2), acik ? '#8C7443' : '#70301F', 1.4, 'stroke-opacity=".55"')
  }).join('')
}

function pul(x, y, sedefMi) {
  const yan = sedefMi ? ['#8E7C5D', '#C9B791'] : ['#050404', '#2E2624']
  const { r, h } = PUL
  const katlar = Array.from({ length: 9 }, (_, i) =>
    dolu(daire(x, y, r, h * i / 9), i > 5 ? yan[1] : yan[0])).join('')
  const ust = dolu(daire(x, y, r, h), `url(#${sedefMi ? 'sedef' : 'obsidyen'})`)
  const halka = (oran, renk, w, op) => cizgi(daire(x, y, r * oran, h), renk, w, `stroke-opacity="${op}"`)
  const detay = sedefMi
    ? halka(0.98, '#FFFDF4', 1.6, 0.9) + halka(0.7, '#9C875F', 2, 0.75) + halka(0.65, '#FFFDF4', 1.4, 0.8) + halka(0.24, '#B99D68', 1.8, 0.8)
    : halka(0.98, '#8B7A72', 1.6, 0.75) + halka(0.7, '#000', 2, 0.8) + halka(0.65, '#75655D', 1.4, 0.75) + halka(0.24, pirinc, 1.8, 0.75)
  return katlar + ust + detay
}

const DIZILIS = { sedef: { 24: 2, 13: 5, 8: 3, 6: 5 }, obsidyen: { 1: 2, 12: 5, 17: 3, 19: 5 } }

function pullar() {
  const liste = Object.entries(DIZILIS).flatMap(([renk, haneler]) => Object.entries(haneler).flatMap(([no, adet]) => {
    const { x, yon } = hane(Number(no))
    return Array.from({ length: adet }, (_, i) => ({ x, y: -yon * (ICY - 1.45 - i * 1.91), sedefMi: renk === 'sedef' }))
  }))
  const golge = liste.map(p => dolu(daire(p.x + 0.22, p.y - 0.2, PUL.r * 1.05), '#04100F')).join('')
  liste.sort((a, b) => b.y - a.y)
  return `<g filter="url(#yumusak)" opacity=".7">${golge}</g>` + liste.map(p => pul(p.x, p.y, p.sedefMi)).join('')
}

/** Noktaları yüz koordinatında (-1..1) verilen zar yüzleri. */
const NOKTALAR = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  5: [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]],
  6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]],
}
function zar(cx, cy, aci, [ustSayi, onSayi, yanSayi]) {
  const k = 0.8
  const yan = aci + sapma > 0 ? -k : k
  const doner = (u, v, z) => [cx + u * cos(aci) - v * sin(aci), cy + u * sin(aci) + v * cos(aci), z]
  const yuzler = [
    [(u, v) => doner(yan, u, k + v), yanSayi, '#B9A582'],
    [(u, v) => doner(u, -k, k + v), onSayi, '#DCCBA8'],
    [(u, v) => doner(u, v, 2 * k), ustSayi, '#FBF4E2'],
  ]
  return yuzler.map(([nokta, sayi, renk]) => {
    const kose = k * 0.86
    const d = yol([nokta(-kose, -kose), nokta(kose, -kose), nokta(kose, kose), nokta(-kose, kose)])
    const benek = NOKTALAR[sayi].map(([a, b]) => dolu(yol(Array.from({ length: 20 }, (_, i) =>
      nokta(a * k * 0.5 + 0.125 * cos(i * PI / 10), b * k * 0.5 + 0.125 * sin(i * PI / 10)))), '#33190F')).join('')
    return dolu(d, renk, `stroke="${renk}" stroke-width="7" stroke-linejoin="round"`) + benek
  }).join('')
}

const gecis = (id, renkler, [x1, y1, x2, y2] = [0, 0, 1, 1]) =>
  `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">` +
  renkler.map(([yer, renk]) => `<stop offset="${yer}" stop-color="${renk}"/>`).join('') + '</linearGradient>'

export function masaSvg(gorunum) {
  const { width, height } = gorunum
  tohum = 7
  kesim = 0
  sapma = gorunum.sapma * PI / 180
  yukseklik = gorunum.yukseklik * PI / 180
  kadraj = kadrajla(gorunum)
  const zemin = yol(kutu(-ICX, -ICY, ICX, ICY))
  const tanimlar =
    gecis('ahsap', [[0, '#7E4C32'], [0.5, '#5C3524'], [1, '#45291F']]) +
    gecis('yan', [[0, '#4A2A1C'], [1, '#1D0E09']], [0, 0, 0, 1]) +
    gecis('kece', [[0, '#22585A'], [0.55, '#184648'], [1, '#113639']]) +
    gecis('sedef', [[0, '#FFFDF6'], [0.35, '#F7ECDA'], [0.6, '#E6E6D8'], [0.8, '#EED9C6'], [1, '#CDB996']]) +
    gecis('obsidyen', [[0, '#6A5B55'], [0.3, '#352B28'], [1, '#120D0C']]) +
    gecis('pirinc', [[0, '#EBCF97'], [1, '#93713C']]) +
    `<filter id="yumusak" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>` +
    `<filter id="genis" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="20"/></filter>` +
    `<clipPath id="tabla"><path d="${zemin}"/></clipPath>`
  const duvarGolgesi = `<g clip-path="url(#tabla)"><g filter="url(#yumusak)" opacity=".55">` +
    dolu(yol(kutu(-ICX - 1, ICY - 0.55, ICX, ICY + 1)), '#030D0D') + dolu(yol(kutu(-ICX - 1, -ICY, -ICX + 0.6, ICY)), '#030D0D') +
    dolu(yol(kutu(0, -ICY, KOPRU / 2 + 0.55, ICY)), '#030D0D') + '</g></g>'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>${tanimlar}</defs>` +
    `<g filter="url(#genis)" opacity=".6">${dolu(yol(kutu(-DISX + 0.4, -DISY - 0.7, DISX + 0.7, DISY - 0.6, TABAN)), '#020B0B')}</g>` +
    dolu(zemin, 'url(#kece)') + ucgenler() + duvarGolgesi + icDuvarlar() + kopru() + cerceve() + pullar() +
    `<g filter="url(#yumusak)" opacity=".65">${dolu(daire(5.1, -0.6, 0.95), '#030D0D')}${dolu(daire(8.3, 0.2, 0.95), '#030D0D')}</g>` +
    zar(8.15, 0.5, 0.75, [5, 6, 3]) + zar(4.85, -0.35, -0.2, [6, 5, 3]) +
    `</svg>`
}

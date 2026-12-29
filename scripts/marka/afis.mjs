// README afişi. Yazılar çizgiye çevrilir, hareket SVG'nin kendi CSS'indedir. Dış kaynak ve betik yoktur, bu yüzden GitHub'da da oynar.
import { readFileSync } from 'node:fs'
import { create } from 'fontkit'
import { brand } from '../../src/brand.ts'
import { amblemler } from './amblem.mjs'

const { petrol, sedef, pirinc, kiremit } = brand.colors
const KIREMIT_ACIK = '#D27B55'
const CEVIZ_ACIK = '#6E4431'
const CUHA = '#174A4B'
const W = 1280
const H = 420

const font = dosya => create(readFileSync(new URL('../../src/app/fonts/' + dosya, import.meta.url)))
const n = v => +v.toFixed(1)

/** Yazıyı verilen boyda çizgiye çevirir. `hiza` 0 soldan, 0.5 ortadan yazar. */
export function yazi(dosya, metin, x, y, boy, renk, hiza = 0) {
  const f = font(dosya)
  const olcek = boy / f.unitsPerEm
  const { glyphs, positions, advanceWidth } = f.layout(metin)
  let ileri = -advanceWidth * olcek * hiza
  const d = glyphs.map((glyph, i) => {
    const yol = glyph.path.scale(olcek, -olcek).translate(x + ileri, y).toSVG()
    ileri += positions[i].xAdvance * olcek
    return yol.replace(/-?\d+\.\d+/g, v => n(Number(v)))
  }).join('')
  return `<path fill="${renk}" d="${d}"/>`
}

const EN = 60
const SOL = 700
const hane = (i, ust) => {
  const x = SOL + i * EN + (i > 3 ? 26 : 0)
  const renk = (i + (ust ? 0 : 1)) % 2 ? sedef : KIREMIT_ACIK
  return ust ? `<path d="M${x} 46H${x + EN}L${x + EN / 2} 190Z" fill="${renk}"/>` : `<path d="M${x} 374H${x + EN}L${x + EN / 2} 230Z" fill="${renk}"/>`
}
const orta = i => SOL + i * EN + EN / 2 + (i > 3 ? 26 : 0)
const acik = `<circle r="25" fill="${sedef}" stroke="${CUHA}" stroke-width="3"/><circle r="15" fill="none" stroke="${pirinc}" stroke-width="4"/>`
const koyu = `<circle r="23.5" fill="#0B2123" stroke="${pirinc}" stroke-width="3"/><circle r="12" fill="none" stroke="${pirinc}" stroke-width="3"/>`
const pul = (x, y, ic, sinif = '') => `<g transform="translate(${x} ${y})"><g${sinif && ` class="${sinif}"`}>${ic}</g></g>`
const yigin = (i, adet, ust, ic) => Array.from({ length: adet }, (_, k) => pul(orta(i), ust ? 73 + k * 51 : 347 - k * 51, ic)).join('')

const BENEK = { 5: [[-14, -14], [14, -14], [0, 0], [-14, 14], [14, 14]], 6: [[-14, -15], [14, -15], [-14, 0], [14, 0], [-14, 15], [14, 15]] }
const zar = (sayi, sinif, x, y) => `<g transform="translate(${x} ${y})"><g class="${sinif}"><rect x="-29" y="-29" width="58" height="58" rx="14" fill="${petrol}" opacity=".45" transform="translate(4 6)"/>` +
  `<rect x="-29" y="-29" width="58" height="58" rx="14" fill="${sedef}"/>${BENEK[sayi].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="5.6" fill="${kiremit}"/>`).join('')}</g></g>`

// Tek döngü 9 saniyedir: zarlar gelir, açık pullar 6 ve 5 oynar, tek duran koyu pul kırılıp bara gider, sahne başa döner.
const stil = `
.z{animation:9s cubic-bezier(.2,.7,.3,1) infinite both}
.z1{animation-name:z1}.z2{animation-name:z2}
@keyframes z1{0%{transform:translate(360px,-120px) rotate(-620deg);opacity:0}2%{opacity:1}12%,92%{transform:none;opacity:1}97%,100%{transform:none;opacity:0}}
@keyframes z2{0%,2%{transform:translate(380px,130px) rotate(700deg);opacity:0}4%{opacity:1}15%,92%{transform:none;opacity:1}97%,100%{transform:none;opacity:0}}
.p{animation:9s cubic-bezier(.45,0,.3,1) infinite both}
.a1{animation-name:a1}.a2{animation-name:a2}.k{animation-name:k}
@keyframes a1{0%,20%{transform:none}29%,92%{transform:translate(386px,-51px)}100%{transform:none}}
@keyframes a2{0%,38%{transform:none}47%,92%{transform:translate(-326px,51px)}100%{transform:none}}
@keyframes k{0%,45%{transform:none}55%,92%{transform:translate(103px,-137px)}100%{transform:none}}
.l{transform-origin:48px 48px;animation:l 9s ease-in-out infinite}
@keyframes l{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}
@media (prefers-reduced-motion:reduce){.z,.p,.l{animation:none}}
`
const amblem = amblemler.koyu.replace(/^<svg[^>]*>|<\/svg>\n?$/g, '')

export const afis = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img"><title>Tavla</title><style>${stil}</style>` +
  `<rect width="${W}" height="${H}" rx="28" fill="${petrol}"/>` +
  `<g transform="translate(64 66) scale(1.5)"><g class="l">${amblem}</g></g>` +
  yazi('cormorant-600.woff2', brand.name, 238, 178, 150, sedef) +
  yazi('onest-400-700.woff2', '3D backgammon for two phones', 66, 280, 34, sedef) +
  yazi('onest-400-700.woff2', 'Türkçe · Русский', 66, 330, 26, pirinc) +
  `<rect x="${SOL - 24}" y="22" width="554" height="376" rx="20" fill="${CEVIZ_ACIK}"/><rect x="${SOL - 4}" y="42" width="514" height="336" rx="8" fill="${CUHA}" stroke="${pirinc}" stroke-width="2"/>` +
  Array.from({ length: 8 }, (_, i) => hane(i, true) + hane(i, false)).join('') +
  `<rect x="${SOL + 4 * EN}" y="42" width="26" height="336" fill="${CEVIZ_ACIK}"/>` +
  yigin(0, 2, true, koyu) + yigin(1, 2, true, acik) + yigin(5, 2, true, koyu) + yigin(7, 1, true, acik) +
  yigin(0, 3, false, koyu) + yigin(4, 2, false, acik) + yigin(7, 1, false, acik) +
  zar(6, 'z z1', SOL + 330, 210) + zar(5, 'z z2', SOL + 404, 216) +
  pul(orta(2), 347, koyu, 'p k') + pul(orta(1), 175, acik, 'p a1') + pul(orta(7), 296, acik, 'p a2') + '</svg>\n'

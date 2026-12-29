// README'nin hareketli SVG'leri: teknoloji logoları, bir hamlenin yolu ve imza. Yazılar çizgidir, hareket dosyanın kendi CSS'indedir, dış kaynak yoktur.
import { brand } from '../../src/brand.ts'
import { yazi } from './afis.mjs'
import { simgeler } from './simgeler.mjs'

const { petrol, sedef, pirinc } = brand.colors
const KOYU = '#0A2022'
const CUHA = '#174A4B'
const SOLUK = '#9DB3AE'
const ONEST = 'onest-400-700.woff2'
const CORMORANT = 'cormorant-600.woff2'
const n = v => +v.toFixed(2)
const svg = (w, h, ad, stil, ic) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img"><title>${ad}</title><style>${stil}</style>${ic}</svg>\n`
const SAKIN = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
const logo = ({ d, renk }, x, y, boy, sinif = '') => `<g transform="translate(${x} ${y}) scale(${n(boy / 24)})"><path${sinif && ` class="${sinif}"`} fill="${renk}" d="${d}"/></g>`

// Logolar 6'lı üç sıra durur, ışık köşeden köşeye geçer. Kartlar koyu olduğu için sayfanın açık ve koyu görünümünde aynı okunur.
const KART = { w: 188, h: 176, ara: 14 }
const kartlar = Object.entries(simgeler)
const SURE = 6
const kart = ([id, simge], i) => {
  const sutun = i % 6
  const sira = Math.floor(i / 6)
  const x = 1 + sutun * (KART.w + KART.ara)
  const y = 9 + sira * (KART.h + KART.ara)
  const gecikme = `style="animation-delay:${n((sutun + sira * 1.4) * .26 - SURE)}s"`
  return `<g transform="translate(${x} ${y})"><g class="k" ${gecikme}>` +
    `<rect width="${KART.w}" height="${KART.h}" rx="24" fill="${KOYU}"/><rect class="i" ${gecikme} width="${KART.w}" height="${KART.h}" rx="24" fill="${simge.renk}"/>` +
    `<rect x="1" y="1" width="${KART.w - 2}" height="${KART.h - 2}" rx="23" fill="none" stroke="${pirinc}" stroke-opacity=".28" stroke-width="2"/>` +
    `<rect class="c" ${gecikme} x="1" y="1" width="${KART.w - 2}" height="${KART.h - 2}" rx="23" fill="none" stroke="${simge.renk}" stroke-width="3"/>` +
    `<g class="b" ${gecikme}>${logo(simge, 55, 26, 78, id === 'react' ? 'r' : '')}</g>` +
    yazi(ONEST, simge.ad, KART.w / 2, 146, 22, sedef, .5) + '</g></g>'
}
export const teknolojiler = svg(1200, 3 * KART.h + 2 * KART.ara + 18, 'Built with', `
.k,.i,.c,.b{animation:${SURE}s ease-in-out infinite}
.k{animation-name:k}.i{opacity:.04;animation-name:i}.c{opacity:0;animation-name:c}.b{transform-origin:94px 65px;animation-name:b}
.r{transform-origin:12px 12px;animation:r 14s linear infinite}
@keyframes k{0%,30%,100%{transform:none}12%{transform:translateY(-8px)}}
@keyframes i{0%,34%,100%{opacity:.04}12%{opacity:.24}}
@keyframes c{0%,36%,100%{opacity:0}12%{opacity:1}}
@keyframes b{0%,30%,100%{transform:none}13%{transform:scale(1.14)}}
@keyframes r{to{transform:rotate(360deg)}}
${SAKIN}`, kartlar.map(kart).join(''))

// Bir hamlenin yolu. Bütün parçalar aynı 12 saniyelik döngüde, yüzdeler TUR içindeki andır.
const TUR = 12
const nokta = ([a, b, c, d], t) => {
  const u = 1 - t
  const eksen = i => u ** 3 * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t ** 3 * d[i]
  return `translate(${n(eksen(0))}px,${n(eksen(1))}px)`
}
const yumusak = t => t * t * (3 - 2 * t)
const ters = yol => [...yol].reverse()
/** Paket yolun üstünde verilen aralıkta görünür ve ilerler. Kuyruğu aynı yolu biraz geriden izleyen küçük noktalardır. */
function paket(ad, yol, bas, son, renk) {
  const adim = 14
  const kareler = Array.from({ length: adim + 1 }, (_, i) => `${n(bas + (son - bas) * i / adim)}%{transform:${nokta(yol, yumusak(i / adim))};opacity:${i === 0 || i === adim ? 0 : 1}}`).join('')
  const stil = `@keyframes ${ad}{0%{transform:${nokta(yol, 0)};opacity:0}${kareler}100%{transform:${nokta(yol, 1)};opacity:0}}.${ad}{animation-name:${ad}}`
  const ic = [[0, 9, 1], [.05, 7, .6], [.1, 5.5, .4], [.15, 4, .25]].map(([geri, r, saydam]) =>
    `<g class="p ${ad}" style="animation-delay:${n(geri - TUR)}s"><circle r="${r}" fill="${renk}" opacity="${saydam}"/>${geri ? '' : `<circle r="18" fill="${renk}" opacity=".22"/>`}</g>`).join('')
  return { stil, ic }
}
const cizgi = ([a, b, c, d]) => `<path d="M${a}C${b} ${c} ${d}" fill="none" stroke="${pirinc}" stroke-opacity=".32" stroke-width="3" stroke-dasharray="2 11" stroke-linecap="round"/>`

const AL = [[222, 200], [310, 130], [400, 130], [492, 176]]
const PG = [[600, 266], [600, 290], [600, 310], [600, 330]]
const AB = [[708, 160], [760, 112], [800, 100], [842, 100]]
const BV = [[910, 100], [950, 104], [970, 130], [982, 168]]
const VE = [[978, 262], [900, 320], [800, 300], [708, 226]]
const ALTIN = '#F2C879'
const paketler = [
  paket('p1', AL, 4, 11, ALTIN), paket('p2', PG, 16, 20, '#7EA2FF'), paket('p3', ters(PG), 21, 25, '#7EA2FF'), paket('p4', ters(AL), 26, 33, sedef),
  paket('p5', AL, 44, 51, ALTIN), paket('p6', PG, 53, 57, '#7EA2FF'), paket('p7', ters(PG), 58, 62, '#7EA2FF'),
  paket('p8', AB, 63, 67, '#FF7A45'), paket('p9', BV, 67.5, 71, '#FF7A45'), paket('pa', VE, 73, 78, ALTIN), paket('pb', ters(VE), 79, 84, sedef),
]

const BENEK = { 3: [[-1, -1], [0, 0], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]] }
const zar = (sayi, x, y, boy, zemin, benek, sinif) => `<g transform="translate(${x} ${y})"><g class="${sinif}"><rect x="${-boy / 2}" y="${-boy / 2}" width="${boy}" height="${boy}" rx="${n(boy * .24)}" fill="${zemin}"/>` +
  BENEK[sayi].map(([a, b]) => `<circle cx="${n(a * boy * .26)}" cy="${n(b * boy * .26)}" r="${n(boy * .095)}" fill="${benek}"/>`).join('') + '</g></g>'

/** Telefondaki küçük masa. İki oyuncu aynı pulları kendi tahtasında ve kendi tarafından görür. */
function telefon(x, y, ad, dil, tahta, donuk, sinif) {
  const hane = i => i % 2 ? tahta.a : tahta.b
  const ucgen = Array.from({ length: 6 }, (_, i) => {
    const sol = 12 + i * 21 + (i > 2 ? 6 : 0)
    return `<path d="M${sol} 44h21l-10.5 66z" fill="${hane(i)}"/><path d="M${sol} 250h21l-10.5 -66z" fill="${hane(i + 1)}"/>`
  }).join('')
  const orta = i => 22.5 + i * 21 + (i > 2 ? 6 : 0)
  const pul = (i, k, ust, renk, s = '') => `<g transform="translate(${orta(i)} ${ust ? 55 + k * 19 : 239 - k * 19})"><circle${s && ` class="${s}"`} r="9.2" fill="${renk}" stroke="${tahta.cizgi}" stroke-width="2"/></g>`
  const taslar = [pul(0, 0, true, tahta.acik), pul(0, 1, true, tahta.acik), pul(3, 0, true, tahta.koyu), pul(5, 0, true, tahta.koyu), pul(5, 1, true, tahta.koyu),
    pul(0, 0, false, tahta.koyu), pul(0, 1, false, tahta.koyu), pul(3, 0, false, tahta.acik), pul(5, 0, false, tahta.acik), pul(5, 1, false, tahta.acik),
    pul(0, 2, true, tahta.acik, sinif + 'h')].join('')
  return `<g transform="translate(${x} ${y})"><rect x="-6" y="-6" width="168" height="306" rx="30" fill="#05090A" stroke="${pirinc}" stroke-width="2.5"/><rect width="156" height="294" rx="24" fill="${tahta.zemin}"/>` +
    `<rect x="56" y="9" width="44" height="9" rx="4.5" fill="#05090A"/><g${donuk ? ' transform="rotate(180 78 147)"' : ''}><rect x="6" y="38" width="144" height="218" rx="8" fill="${tahta.kece}" stroke="${tahta.cizgi}" stroke-width="2.5"/>${ucgen}<rect x="75" y="40" width="6" height="214" fill="${tahta.cizgi}" opacity=".55"/>${taslar}</g>` +
    zar(5, 62, 147, 25, tahta.acik, tahta.koyu, sinif + 'z') + zar(3, 95, 147, 25, tahta.acik, tahta.koyu, sinif + 'z') +
    `<rect x="42" y="266" width="72" height="16" rx="8" fill="${tahta.cizgi}" class="${sinif}d"/></g>` +
    yazi(ONEST, ad, x + 78, y + 338, 27, sedef, .5) + yazi(ONEST, dil, x + 78, y + 366, 18, pirinc, .5)
}
const NEON = { zemin: '#160B33', kece: '#1B1140', a: '#D9368F', b: '#5FE3E6', cizgi: '#4FE8F0', acik: '#EAF6FF', koyu: '#3A0F3F' }
const GUL = { zemin: '#3A0F20', kece: '#5A1B33', a: '#F2B8C6', b: '#C2476B', cizgi: '#E9A6B4', acik: '#FFF1EE', koyu: '#4A0A1D' }

const ADIM = [['Ali rolls', 0, 11], ['Server decides', 11, 33], ['Ali confirms', 33, 62], ['Vera sees it', 62, 97]]
const adim = ([ad], i) => {
  const x = 240 + i * 240
  return `<g class="s" style="animation-name:s${i}"><circle cx="${x}" cy="478" r="8" fill="${pirinc}"/>${yazi(ONEST, ad, x, 516, 25, sedef, .5)}</g>`
}
const adimStil = ([, bas, son], i) => `@keyframes s${i}{0%${bas ? `,${bas}%` : ''}{opacity:${bas ? .3 : 1}}${bas + 1.5}%,${son}%{opacity:1}${son + 1.5}%,100%{opacity:.3}}`

export const yolculuk = svg(1200, 550, 'How a move travels', `
.p,.d1,.d2,.az,.vz,.ah,.vh,.ad,.sv,.db,.ab,.s{animation:${TUR}s linear infinite both}
.d1,.d2,.az,.vz{transform-box:fill-box;transform-origin:center}
.d1{animation-name:d1}.d2{animation-name:d2}
@keyframes d1{0%,11%{transform:none}13%{transform:translate(-6px,-24px) rotate(200deg)}16%,100%{transform:rotate(360deg)}}
@keyframes d2{0%,11.5%{transform:none}14%{transform:translate(6px,-30px) rotate(-220deg)}17%,100%{transform:rotate(-360deg)}}
.az{animation-name:az}.vz{animation-name:vz}
@keyframes az{0%,32.5%{transform:scale(0) rotate(-180deg);opacity:0}35%,96%{transform:none;opacity:1}98%,100%{transform:scale(0);opacity:0}}
@keyframes vz{0%,83.5%{transform:scale(0) rotate(-180deg);opacity:0}86%,96%{transform:none;opacity:1}98%,100%{transform:scale(0);opacity:0}}
.ah,.vh{animation-timing-function:cubic-bezier(.45,0,.3,1)}
.ah{animation-name:ah}.vh{animation-name:vh}
@keyframes ah{0%,36%{transform:none}40%,96%{transform:translate(69px,127px)}99%,100%{transform:none}}
@keyframes vh{0%,87%{transform:none}91%,96%{transform:translate(69px,127px)}99%,100%{transform:none}}
.vd{opacity:.35}.ad{animation-name:ad}
@keyframes ad{0%{opacity:1}5%,41%{opacity:.35}42%,45%{opacity:1}47%,96%{opacity:.35}100%{opacity:1}}
.sv,.db,.ab{opacity:0}.sv{animation-name:sv}.db{animation-name:db}.ab{animation-name:ab}
@keyframes sv{0%,10.5%,17%,50.5%,55%,77.5%,81%,100%{opacity:0}12%,52%,79%{opacity:1}}
@keyframes db{0%,19.5%,24%,56.5%,61%,100%{opacity:0}21%,58%{opacity:1}}
@keyframes ab{0%,66%,72%,100%{opacity:0}67.5%{opacity:1}}
.s{opacity:.3}${ADIM.map(adimStil).join('')}
${paketler.map(p => p.stil).join('')}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.p{opacity:0}.s{opacity:1}}`,
`<defs><radialGradient id="g" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#1B5254"/><stop offset="1" stop-color="${KOYU}"/></radialGradient></defs><rect width="1200" height="550" rx="28" fill="url(#g)"/>` +
[AL, PG, AB, BV, VE].map(cizgi).join('') +
telefon(62, 62, 'Ali', 'Türkçe', NEON, false, 'a') + telefon(982, 62, 'Vera', 'Русский', GUL, true, 'v') +
`<rect x="492" y="96" width="216" height="170" rx="28" fill="${petrol}" stroke="${pirinc}" stroke-width="2.5"/><rect class="sv" x="492" y="96" width="216" height="170" rx="28" fill="${CUHA}" stroke="${ALTIN}" stroke-width="5"/>` +
zar(5, 566, 166, 54, sedef, petrol, 'd1') + zar(3, 634, 166, 54, sedef, petrol, 'd2') + yazi(ONEST, 'Server', 600, 238, 24, sedef, .5) +
`<circle class="db" cx="600" cy="376" r="54" fill="#5B86F0" opacity=".3"/>` + logo(simgeler.postgres, 566, 342, 68) + yazi(ONEST, 'Postgres', 600, 440, 23, SOLUK, .5) +
`<circle class="ab" cx="876" cy="100" r="48" fill="#FF5416" opacity=".35"/>` + logo(simgeler.ably, 850, 74, 52) + yazi(ONEST, 'Ably', 876, 162, 23, SOLUK, .5) +
paketler.map(p => p.ic).join('') + ADIM.map(adim).join(''))

// İmza kendini çizer, içi dolar, sonra ışık geçer.
const isim = yazi(CORMORANT, 'Göktürk Doğan', 600, 178, 132, 'url(#a)', .5)
const isimYolu = isim.match(/ d="([^"]+)"/)[1]
export const imza = svg(1200, 250, 'Developed by Göktürk Doğan', `
.c{stroke-dasharray:520;animation:c 9s ease-in-out infinite both}.d{animation:d 9s ease-in-out infinite both}.l{transform-origin:600px 218px;animation:l 9s ease-in-out infinite both}
.p{transform:translateX(-900px);animation:p 9s linear infinite both}
@keyframes c{0%{stroke-dashoffset:520}30%,92%{stroke-dashoffset:0;opacity:1}98%,100%{stroke-dashoffset:0;opacity:0}}
@keyframes d{0%,20%{opacity:0}36%,92%{opacity:1}98%,100%{opacity:0}}
@keyframes l{0%,14%{transform:scaleX(0)}38%,92%{transform:none;opacity:1}98%,100%{transform:none;opacity:0}}
@keyframes p{0%,42%{transform:translateX(-900px)}62%,100%{transform:translateX(900px)}}
${SAKIN}`,
`<defs><linearGradient id="a" x1="0" x2="1"><stop offset="0" stop-color="${sedef}"/><stop offset=".55" stop-color="${ALTIN}"/><stop offset="1" stop-color="#D27B55"/></linearGradient>` +
`<linearGradient id="b" x1="0" x2="1"><stop offset="0" stop-color="#FFF" stop-opacity="0"/><stop offset=".5" stop-color="#FFF" stop-opacity=".9"/><stop offset="1" stop-color="#FFF" stop-opacity="0"/></linearGradient>` +
`<radialGradient id="g" cx=".5" cy=".5" r=".7"><stop offset="0" stop-color="#1B5254"/><stop offset="1" stop-color="${KOYU}"/></radialGradient><clipPath id="y"><path d="${isimYolu}"/></clipPath></defs>` +
`<rect width="1200" height="250" rx="28" fill="url(#g)"/>` + yazi(ONEST, 'Developed by', 600, 58, 28, SOLUK, .5) +
`<g class="d">${isim}</g><path class="c" d="${isimYolu}" fill="none" stroke="${ALTIN}" stroke-width="1.6"/>` +
`<g clip-path="url(#y)"><path class="p" d="M520 60h110l-60 150h-110z" fill="url(#b)"/></g><rect class="l" x="420" y="216" width="360" height="3" rx="1.5" fill="${pirinc}"/>`)

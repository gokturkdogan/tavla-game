// 16 ücretsiz avatarın özgün vektör çizimi. Ortak dil: 96 birimlik kare, sol üstten ışık,
// sağ alt kenarda aynı yumuşak gölge, ceviz tonunda yuvarlak uçlu çizgi. Altınla alınan hareketliler ozel-avatarlar.mjs içindedir.
import { brand } from '../../src/brand.ts'

const { ceviz, petrol, sedef, pirinc, kiremit } = brand.colors
export const MUREKKEP = '#2A1914'
let sayac = 0

/** Mutlak M, L, C, Q, Z komutlarından oluşan yolu x = 48 eksenine göre yansıtır. */
export const ayna = d => d.replace(/(-?[\d.]+)[ ,](-?[\d.]+)/g, (_, x, y) => `${+(96 - x).toFixed(2)} ${y}`)
/** Mutlak eğrilerle elips, böylece `ayna` bunda da çalışır. */
export function elips(x, y, rx, ry = rx) {
  const n = v => +v.toFixed(2)
  const [l, r, t, b] = [n(x - rx), n(x + rx), n(y - ry), n(y + ry)]
  const [kl, kr, kt, kb] = [n(x - rx * 0.552), n(x + rx * 0.552), n(y - ry * 0.552), n(y + ry * 0.552)]
  return `M${l} ${n(y)}C${l} ${kt} ${kl} ${t} ${n(x)} ${t}C${kr} ${t} ${r} ${kt} ${r} ${n(y)}` +
    `C${r} ${kb} ${kr} ${b} ${n(x)} ${b}C${kl} ${b} ${l} ${kb} ${l} ${n(y)}Z`
}
export const duz = (d, fill) => `<path d="${d}" fill="${fill}"/>`
export const cift = (d, fill) => duz(d + ayna(d), fill)
export const cizgi = (d, w = 2.4, renk = MUREKKEP) =>
  `<path d="${d}" fill="none" stroke="${renk}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
/** Dolu biçim ve ışığın görmediği sağ alt kenarın gölgesi. */
export function hacim(d, fill, dx = -5, dy = -4) {
  const id = 'k' + ++sayac
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${fill}"/><g clip-path="url(#${id})">` +
    `<path d="M-99 -99H199V199H-99Z${d}" transform="translate(${dx} ${dy})" fill="${MUREKKEP}" fill-opacity=".2" fill-rule="evenodd"/></g>`
}
export const ciftHacim = (d, fill) => hacim(d, fill) + hacim(ayna(d), fill)
export const goz = (x, y, r = 3) => duz(elips(x, y, r, r * 1.1), MUREKKEP) + duz(elips(x - r * 0.35, y - r * 0.4, r * 0.32), '#fff')
export const gozler = (dx, y, r) => goz(48 - dx, y, r) + goz(48 + dx, y, r)

export const buyut = (o, ic, x = 48, y = 52) => `<g transform="translate(${+(x - x * o).toFixed(2)} ${+(y - y * o).toFixed(2)}) scale(${o})">${ic}</g>`

const OMUZ = 'M8 100C10 84 27 77 48 77C69 77 86 84 88 100Z'
/** İnsan portrelerinin ortak iskeleti. Yüz oranı, bakış, ağız ve aksesuar her karakterde ayrıdır. */
function yuz({ ten, giysi, arka = '', on = '', en = 17, boy = 21, kulak = true, kapali = false, kas = MUREKKEP, agiz = 'M42 58.5Q48 64 54 58.5' }) {
  const gozCizimi = kapali ? cizgi('M37.5 47.5Q41 50.5 44.5 47.5M51.5 47.5Q55 50.5 58.5 47.5', 2.4) : gozler(7.5, 47, 2.7)
  return buyut(1.12, arka + hacim(OMUZ, giysi) +
    duz('M40.5 60H55.5V72L63 77.5Q48 91 33 77.5L40.5 72Z', ten) + duz('M40.5 64Q48 72 55.5 64V69Q48 77 40.5 69Z', '#2A191433') +
    (kulak ? hacim(elips(48 - en, 49, 4, 5), ten) + hacim(elips(48 + en, 49, 4, 5), ten) : '') +
    hacim(elips(48, 47, en, boy), ten) + gozCizimi + cizgi('M37 41.5Q40.5 39 44 41M52 41Q55.5 39 59 41.5', 2.2, kas) +
    cizgi('M48.5 49.5Q51 54 47.5 54.5', 1.8, '#2A191488') + (agiz ? cizgi(agiz, 2.2, '#7A2E24') : '') + on)
}

const dikenler = Array.from({ length: 27 }, (_, i) => {
  const aci = Math.PI * (0.86 + (1.28 * i) / 26)
  const r = i % 2 ? 41 : 31
  return `${i ? 'L' : 'M'}${(48 + r * Math.cos(aci)).toFixed(1)} ${(53 + r * Math.sin(aci)).toFixed(1)}`
}).join('') + 'Z'
const cicek = (x, y, r, renk) =>
  [0, 1, 2, 3, 4].map(i => {
    const a = (i * 72 - 90) * Math.PI / 180
    return duz(elips(+(x + r * Math.cos(a)).toFixed(1), +(y + r * Math.sin(a)).toFixed(1), r * 0.72), renk)
  }).join('') + duz(elips(x, y, r * 0.55), pirinc)
const bukleler = [[25, 45, 10.5], [25, 32, 10.5], [34, 22, 10.5], [48, 18, 11], [62, 22, 10.5], [71, 32, 10.5], [71, 45, 10.5], [26, 57, 9], [70, 57, 9]]

const cizimler = {
  tilki: ['#1F5052', () => buyut(0.96,
    hacim('M14 102C16 82 32 72 48 72C64 72 80 82 82 102Z', '#C4622F') +
    ciftHacim('M21 40L21 7L45 25Z', '#D9743A') + cift('M26 31L25.5 16L37 25Z', MUREKKEP) +
    hacim('M27 68C23 74 23 82 28 85C40 91 56 91 68 85C73 82 73 74 69 68Z', sedef) + hacim('M52 82L66 80L69 96L55 98Z', sedef) +
    cizgi('M54.5 89.5L67 87.5', 3.4, kiremit) +
    hacim('M18 36C22 23 36 19 48 19C60 19 74 23 78 36C79 50 63 62 48 74C33 62 17 50 18 36Z', '#D9743A') +
    cift('M18 38C31 37 43 50 48 74C33 62 18 51 18 38Z', '#FBF3E2') +
    gozler(11.5, 43, 3.4) + duz(elips(48, 68, 4.6, 3.6), MUREKKEP), 48, 40)],

  vasak: ['#7B3E33', () => buyut(0.86,
    hacim('M18 98C20 82 32 74 48 74C64 74 76 82 78 98Z', '#C79A6B') +
    ciftHacim('M22 38L21 13L44 27Z', '#D9B184') + cift('M26 31L25 20L36 27Z', '#8C5B3E') +
    cizgi('M22 15L19 3M74 15L77 3', 4) +
    ciftHacim('M24 42L11 52L20 55L13 65L25 65L22 75L48 78V42Z', sedef) +
    hacim('M22 45C21 30 34 23 48 23C62 23 75 30 74 45C75 60 62 72 48 72C34 72 21 60 22 45Z', '#D9B184') +
    cizgi('M48 27V35M41 28.5L42.5 35M55 28.5L53.5 35M26 52L33 53M27 58L34 57M70 52L63 53M69 58L62 57', 2.6, '#8C5B3E') +
    duz(elips(48 - 11, 46, 5.4, 4.4) + elips(48 + 11, 46, 5.4, 4.4), '#F0CE5E') + duz(elips(37, 46, 2.1, 3.8) + elips(59, 46, 2.1, 3.8), MUREKKEP) +
    duz(elips(42.5, 62, 7.5, 6) + elips(53.5, 62, 7.5, 6), sedef) + duz('M43 54H53L48 60Z', kiremit) + cizgi('M48 60V63Q45 67 41 65M48 63Q51 67 55 65', 2) +
    cizgi(elips(74, 23, 4.2), 2.8, '#F0CE5E'), 48, 66)],

  kuzgun: [pirinc, () =>
    hacim('M10 100C10 76 22 58 44 58C62 58 72 78 74 100Z', '#26303F') +
    hacim('M58 31C74 28 88 37 93 51C82 48 72 53 58 53Z', '#171D27') + cizgi('M62 43C73 40 82 44 90 50', 1.8, '#5C6675') +
    hacim('M40 22C32 10 20 9 14 12C19 16 21 19 21 23C16 23 12 25 10 29C18 30 22 34 24 40Z', '#323E50') +
    hacim(elips(43, 42, 24, 23), '#323E50') +
    cizgi('M24 74Q28 79 32 74M36 72Q40 77 44 72M30 84Q34 89 38 84M42 82Q46 87 50 82', 2.4, '#5C6675') +
    duz(elips(50, 39, 8.5), '#FBF3E2') + goz(51, 39, 4.4) + cizgi(elips(50, 39, 9), 3, '#F0CE5E') + cizgi('M56 46C63 60 65 76 62 97', 1.8, '#F0CE5E')],

  karaca: ['#8FA58A', () => buyut(0.92,
    hacim('M35 66L25 98H71L61 66Z', '#B97A4C') + duz('M39 74H57L63 98H33Z', sedef) +
    cizgi('M42 27C41 18 34 15 34 4M38 15L28 11M54 27C55 18 62 15 62 4M58 15L68 11', 4.4, ceviz) +
    ciftHacim('M36 38C24 25 11 25 5 29C10 42 24 47 36 45Z', '#B97A4C') + cift('M33 39C25 31 16 30 11 32C16 40 25 43 33 42Z', '#E8BE9C') +
    hacim('M31 38C31 26 39 23 48 23C57 23 65 26 65 38C66 50 60 58 59 68C57 79 39 79 37 68C36 58 30 50 31 38Z', '#B97A4C') +
    duz(elips(48, 70, 9.5, 7.5), sedef) + duz(elips(48, 66.5, 5.4, 3.8), MUREKKEP) + cizgi('M43.5 73.5Q48 76.5 52.5 73.5', 2) +
    gozler(11.5, 47, 3.8) + duz(elips(43, 33, 1.7) + elips(48, 30, 1.7) + elips(53, 33, 1.7), sedef) + cicek(67, 34, 6.2, kiremit), 48, 82)],

  baykus: ['#2E4163', () =>
    ciftHacim('M21 42L17 12L42 24Z', '#7A4E31') + hacim('M20 100C16 84 24 74 22 60C14 34 30 19 48 19C66 19 82 34 74 60C72 74 80 84 76 100Z', '#94623F') +
    duz('M31 100C29 80 37 70 48 70C59 70 67 80 65 100Z', '#E3C798') +
    cizgi('M38 80Q41 84 44 80M52 80Q55 84 58 80M45 89Q48 93 51 89', 2.4, '#94623F') +
    ciftHacim('M22 64C12 74 13 90 18 100H30C31 86 28 74 22 64Z', '#7A4E31') +
    duz(elips(34, 43, 14.5) + elips(62, 43, 14.5), '#FBF3E2') + goz(35.5, 44, 6.4) + goz(60.5, 44, 6.4) +
    cizgi(elips(34, 43, 14.5) + elips(62, 43, 14.5), 3.4, pirinc) + hacim('M48 49L54.5 57L48 68L41.5 57Z', '#E08A3C')],

  fok: ['#A9C6C8', () =>
    hacim('M14 98C18 82 22 74 22 52C22 34 34 26 48 26C62 26 74 34 74 52C74 74 78 82 82 98Z', '#66798A') +
    gozler(13.5, 51, 5) + duz(elips(40, 65, 10, 8) + elips(56, 65, 10, 8), '#D3DEDF') + duz(elips(48, 58, 6, 4.2), MUREKKEP) +
    cizgi('M48 62V67Q45 71 41 69M48 67Q51 71 55 69', 2) + cizgi('M29 63L17 60M29 67L16 68M67 63L79 60M67 67L80 68', 1.8) +
    hacim('M24 36C24 18 34 11 48 11C62 11 72 18 72 36Z', kiremit) + cizgi('M38 15Q34 23 34 32M48 13V32M58 15Q62 23 62 32', 2, '#7E3624') +
    hacim('M23 31H73Q77 31 77 35.5V38.5Q77 43 73 43H23Q19 43 19 38.5V35.5Q19 31 23 31Z', sedef) + hacim(elips(48, 9, 6.5), sedef)],

  kirpi: ['#D9C08E', () => buyut(0.95,
    hacim('M20 98C22 84 34 78 48 78C62 78 74 84 76 98Z', '#C99C6D') + hacim(dikenler, '#5A3A2C') +
    cizgi('M27 34L31 40M37 25L39 32M48 22V29M59 25L57 32M69 34L65 40', 2.4, '#A67C5B') +
    ciftHacim(elips(27, 47, 5.5), '#C99C6D') +
    hacim('M23 57C23 44 37 39 48 47C59 39 73 44 73 57C73 70 61 79 48 79C35 79 23 70 23 57Z', '#EBCDA3') +
    gozler(11, 57, 3.6) + duz(elips(48, 66, 5.4, 4.4), MUREKKEP) + cizgi('M48 70Q45 74 42 73M48 70Q51 74 54 73', 2) +
    ciftHacim('M48 84L30 76V92Z', petrol) + hacim(elips(48, 84, 4.5, 5), '#1F5052'), 48, 40)],

  leylek: ['#3F7274', () =>
    hacim('M20 100C24 82 40 76 58 76C76 76 88 84 92 100Z', sedef) +
    hacim('M44 40C46 54 52 62 46 82L70 84C76 66 74 54 74 40Z', sedef) +
    hacim('M46 32L3 49L46 48Z', '#E0743A') + cizgi('M11 47.5L45 41', 1.8, '#8F3D1E') +
    hacim(elips(58, 38, 17, 16), sedef) + goz(53, 38, 3.8) +
    hacim('M45 23V6H73V23Z', ceviz) + duz('M45 16H73V23H45Z', kiremit) + hacim('M36 22H82Q85 22 85 25Q85 28 82 28H36Q33 28 33 25Q33 22 36 22Z', ceviz)],

  kaptan: ['#7FA6A8', () => yuz({ ten: '#E3AE84', giysi: '#1E2C47', agiz: '', kas: '#D8D0C0', en: 18, on:
    hacim('M29.5 47C27 72 36 85 48 85C60 85 69 72 66.5 47C63 56 57 56 48 56C39 56 33 56 29.5 47Z', '#F1EADC') +
    duz('M43 60H53Q52 66.5 48 66.5Q44 66.5 43 60Z', '#B4614C') + hacim('M48 56C42 52.5 35 56 32 62C39 65 45 63 48 60C51 63 57 65 64 62C61 56 54 52.5 48 56Z', '#FFF9EC') +
    hacim('M24 26C22 13 36 9 48 9C60 9 74 13 72 26L67 31H29Z', '#FFF9EC') + hacim('M29 26H67V34H29Z', '#1E2C47') +
    hacim('M28 33H68C68 38 64 39.5 60 38.5C52 36.5 44 36.5 36 38.5C32 39.5 28 38 28 33Z', '#33486F') + cizgi('M34 35.5H46', 1.6, '#9DB2D6') + hacim(elips(48, 24, 5.5), pirinc) + duz(elips(48, 24, 2), sedef) })],

  bahcivan: ['#B65D44', () => yuz({ ten: '#CE9466', giysi: '#5F8160', kas: '#5B3222', on:
    [[29, 44, 6.5], [27, 53, 6.3], [25.5, 62, 6], [25, 70.5, 5.5], [25, 78, 5]].map(([x, y, r]) => ciftHacim(elips(x, y, r, r * 0.95), '#5B3222')).join('') +
    cift(elips(25, 83.5, 4, 2.6), '#F0CE5E') + cift('M22 85H28L30 92H20Z', '#5B3222') +
    duz([[37, 54], [40, 56.5], [36, 58], [59, 54], [56, 56.5], [60, 58]].map(([x, y]) => elips(x, y, 1.1)).join(''), '#9C5E38') +
    hacim(elips(48, 31, 37, 8.5), '#E7C67B') + hacim('M30 30C30 13 38 8 48 8C58 8 66 13 66 30Q48 36 30 30Z', '#E7C67B') +
    duz('M30 23Q48 29 66 23V30.5Q48 36.5 30 30.5Z', petrol) + cicek(61, 27, 5, '#FBF3E2') })],

  muzisyen: [pirinc, () => yuz({ ten: '#F1C9A5', giysi: '#1F5052', kas: '#7C2F1C', kapali: true, agiz: '', en: 16, boy: 21.5, on:
    duz('M42.5 57.5H53.5Q53 64.5 48 64.5Q43 64.5 42.5 57.5Z', '#7A2E24') +
    hacim('M29 48C24 25 35 13 51 13C68 13 73 28 67 48C66 40 63 36 59 33C50 38 40 37 35 37C32 40 30 43 29 48Z', '#9A3D22') + cizgi('M40 31C46 31 54 28 58 22M34 30C38 28 42 25 44 20', 2, '#6F2814') +
    cizgi('M28 48C21 12 75 12 68 48', 5, '#FBF3E2') + ciftHacim('M30 38Q33 38 33 41V57Q33 60 30 60C23 60 20 55 20 49C20 43 23 38 30 38Z', petrol) +
    cizgi('M41 88V97M55 88V97', 2.4, sedef) })],

  ogretmen: ['#5F8068', () => yuz({ ten: '#E5B68F', giysi: '#5E4468', kas: '#8F8778', en: 15.5, arka: hacim(elips(48, 17, 11.5, 10), '#E4DED2'), on:
    hacim('M29.5 50C26 30 36 20 48 20C60 20 70 30 66.5 50C64 41 59 34 48 31C37 34 32 41 29.5 50Z', '#E4DED2') + cizgi('M40.5 15Q48 10 55.5 15', 1.8, '#A79F92') +
    cizgi(elips(40, 48, 6.8) + elips(56, 48, 6.8) + 'M46.8 47Q48 45.8 49.2 47', 2.6, ceviz) +
    [34, 39, 44.5, 51.5, 57, 62].map((x, i) => duz(elips(x, 81 + [0, 3.5, 5.2, 5.2, 3.5, 0][i], 2.8), '#FBF3E2')).join('') })],

  usta: ['#E2CFA4', () => yuz({ ten: '#BC7F54', giysi: '#FBF3E2', en: 19, boy: 20.5, kas: '#2F1D17', agiz: '', on:
    duz('M41 60H55Q54 67.5 48 67.5Q42 67.5 41 60Z', '#FBF3E2') + hacim('M48 55.5C43 52 35 53.5 31 58.5C34 63 43 63.5 48 60C53 63.5 62 63 65 58.5C61 53.5 53 52 48 55.5Z', '#2F1D17') +
    hacim('M27 32C22 17 34 8 50 8.5C66 9 74 19 70 32Q48 26 27 32Z', '#7A6654') + cizgi('M37 13Q33 19 33.5 26M49 9.5V25M60 12Q64 18 63.5 26', 1.8, '#5A4A3C') +
    hacim('M25 33C27 27 37 26 48 26C59 26 69 27 71 33C64 37 57 35 48 35C39 35 32 37 25 33Z', '#4B3D33') +
    hacim('M31 100V80H38V88H58V80H65V100Z', '#1F5052') })],

  dansci: ['#3F7274', () => yuz({ ten: '#8E5A39', giysi: pirinc, en: 15.5, agiz: '', arka: bukleler.map(([x, y, r]) => hacim(elips(x, y, r), '#2E1C18')).join(''), on:
    hacim('M31 42C31 28 38 22 48 22C58 22 65 28 65 42C60 32 54 31 48 31C42 31 36 32 31 42Z', '#2E1C18') +
    hacim('M25 33C33 19 63 19 71 33L68.5 39C60 27 36 27 27.5 39Z', kiremit) + cizgi(elips(31, 58.5, 5) + elips(65, 58.5, 5), 2.6, '#F0CE5E') + duz('M41 57.5Q48 66 55 57.5Z', '#FFF9EC') })],

  komsu: ['#C9D3C0', () =>
    buyut(1.06, hacim(OMUZ, '#1F5052') + hacim('M21 50C19 24 32 11 48 11C64 11 77 24 75 50C75 68 66 82 48 84C30 82 21 68 21 50Z', kiremit) +
    hacim('M40 76L22 95L38 97L48 84L58 97L74 95L56 76Z', kiremit) + hacim(elips(48, 80, 6, 4.5), '#B45A40') +
    duz([[27, 40], [33, 25], [48, 17], [63, 25], [69, 40], [27, 56], [69, 56], [34, 70], [62, 70]].map(([x, y]) => elips(x, y, 1.8)).join(''), '#FBF3E2') +
    hacim('M31 50C31 34 38 28 48 28C58 28 65 34 65 50C65 62 58 71 48 71C38 71 31 62 31 50Z', '#DFA97F') +
    gozler(7.5, 49, 2.6) + cizgi('M37 43.5Q40.5 40.5 44 43M52 43Q55.5 40.5 59 43.5', 2.2, '#4A2A1D') + cizgi('M48.5 51.5Q51 56 47.5 56.5', 1.8, '#7A4330') +
    cizgi('M42 61Q48 66 54 61', 2.2, '#7A2E24') + duz(elips(37, 57, 3.2, 2.3) + elips(59, 57, 3.2, 2.3), '#CC7A5C'))],

  pilot: ['#5F7FA0', () => yuz({ ten: '#AE7048', giysi: '#5A3A2C', kulak: false, agiz: 'M42 59.5Q49 63.5 54.5 57.5', on:
    hacim('M26 62C20 26 33 11 48 11C63 11 76 26 70 62C68 67 64 68 62 64C65 46 62 36 48 36C34 36 31 46 34 64C32 68 28 67 26 62Z', '#8A5636') +
    cizgi('M33 60C31 46 34 36.5 48 36.5C62 36.5 65 46 63 60', 3, '#DDB98A') + ciftHacim(elips(27.5, 51, 5.5, 6.5), '#5A3A2C') +
    duz('M28 24H68V30H28Z', MUREKKEP) + hacim(elips(38, 26, 9.5, 8), '#BFE0E4') + hacim(elips(58, 26, 9.5, 8), '#BFE0E4') + cizgi(elips(38, 26, 9.5, 8) + elips(58, 26, 9.5, 8), 3, '#F0CE5E') +
    cizgi('M34 25L37.5 21.5M54 25L57.5 21.5', 2.2, '#fff') + hacim('M31 77Q48 90 65 77L68 86Q48 99 28 86Z', '#FBF3E2') })],
}

export const avatarKimlikleri = Object.keys(cizimler)

/** Zemin verilmezse çizim saydam kalır. */
export function portre([zemin, ciz]) {
  sayac = 0
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${zemin ? `<path fill="${zemin}" d="M0 0H96V96H0Z"/>` : ''}${ciz()}</svg>\n`
}

export const avatarSvg = kimlik => portre(cizimler[kimlik])

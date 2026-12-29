// Altınla alınan 12 hareketli avatar. Hareket SVG'nin içindedir (SMIL), betik ve biçim kuralı gerektirmez.
// Her birinin azaltılmış hareket için aynı çizimden üretilen durağan eşi vardır.
import { brand } from '../../src/brand.ts'
import { ayna, buyut, cift, ciftHacim, cizgi, duz, elips, gozler, hacim, MUREKKEP, portre } from './avatarlar.mjs'

const { pirinc, kiremit, sedef } = brand.colors
let hareketli = true

const YUMUSAK = '.45 0 .55 1'
const sureler = (degerler, sure, gecikme) => {
  const adim = degerler.length - 1
  return ` values="${degerler.join(';')}" dur="${sure}s" begin="${-gecikme}s" repeatCount="indefinite" calcMode="spline" keySplines="${Array(adim).fill(YUMUSAK).join(';')}"`
}
/** Grubu sürekli oynatır. İlk ve son değer aynıdır, döngünün ek yeri görünmez. Negatif başlangıç grupları birbirinden ayırır. */
const oynat = (tur, degerler, sure, ic, gecikme = 0) =>
  (hareketli ? `<g>${`<animateTransform attributeName="transform" type="${tur}"${sureler(degerler, sure, gecikme)}/>`}${ic}</g>` : ic)
const kay = (degerler, sure, ic, gecikme) => oynat('translate', degerler, sure, ic, gecikme)
const don = (acilar, x, y, sure, ic, gecikme) => oynat('rotate', acilar.map(aci => `${aci} ${x} ${y}`), sure, ic, gecikme)
/** Merkezinden büyür. `oranlar` "en boy" biçimindedir. */
const buyu = (oranlar, x, y, sure, ic, gecikme) =>
  (hareketli ? `<g transform="translate(${x} ${y})">${oynat('scale', oranlar, sure, `<g transform="translate(${-x} ${-y})">${ic}</g>`, gecikme)}</g>` : ic)
const sol = (degerler, sure, ic, gecikme = 0, durgun = degerler[0]) =>
  `<g opacity="${durgun}">${hareketli ? `<animate attributeName="opacity"${sureler(degerler, sure, gecikme)}/>` : ''}${ic}</g>`
/** Göz kapağı: çoğu zaman görünmez, kısa süre iner. */
const kirp = (ic, gecikme = 0) => (hareketli ? sol([0, 0, 0, 0, 0, 0, 0, 0, 1, 0], 4.6, ic, gecikme) : '')
const kapak = (dx, y, r, renk) => kirp(duz(elips(48 - dx, y, r) + elips(48 + dx, y, r), renk) + cizgi(`M${48 - dx - r * 0.7} ${y}H${48 - dx + r * 0.7}M${48 + dx - r * 0.7} ${y}H${48 + dx + r * 0.7}`, 2))
const yildiz = (x, y, r, renk = '#FFF3D0') => duz(`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`, renk)
const yildizlar = (yerler, renk) => yerler.map(([x, y, r], i) => sol([0.25, 1, 0.25], 2.2 + (i % 3) * 0.7, yildiz(x, y, r, renk), i * 0.6, 0.85)).join('')
/** Aslanın yelesi: uçları yuvarlak dilimli halka. */
const yele = (dis, ic, dilim) => Array.from({ length: dilim }, (_, i) => {
  const nokta = (r, adim) => `${(48 + r * Math.sin((i + adim) * 2 * Math.PI / dilim)).toFixed(1)} ${(48 - r * Math.cos((i + adim) * 2 * Math.PI / dilim)).toFixed(1)}`
  return `${i ? '' : `M${nokta(ic, 0)}`}C${nokta(dis * 1.12, 0.12)} ${nokta(dis * 1.12, 0.88)} ${nokta(ic, 1)}`
}).join('') + 'Z'

const cizimler = {
  hayalet: ['#2B2A4C', () =>
    yildizlar([[14, 18, 5], [82, 24, 4], [76, 62, 5], [12, 58, 3.5], [60, 8, 3]]) +
    buyu(['1 1', '.8 1', '1 1'], 48, 90, 3.2, duz(elips(48, 90, 22, 4), '#17162E')) +
    kay(['0 2', '0 -4', '0 2'], 3.2,
      hacim('M22 46C22 26 33 14 48 14C63 14 74 26 74 46V80Q69 87 63 80Q58 74 53 80Q48 87 43 80Q38 74 33 80Q27 87 22 80Z', '#F4F1FB') +
      ciftHacim('M23 50Q11 50 10 60Q14 66 25 62Z', '#F4F1FB') +
      duz(elips(38, 42, 4.6, 6.4) + elips(58, 42, 4.6, 6.4), MUREKKEP) + duz(elips(36.4, 39, 1.6) + elips(56.4, 39, 1.6), '#fff') +
      kapak(10, 42, 6.6, '#F4F1FB') + duz(elips(29, 52, 4.6, 3) + elips(67, 52, 4.6, 3), '#F0A6B6') + duz('M42 52Q48 50 54 52Q54 62 48 62Q42 62 42 52Z', '#7A2E44') + duz('M44.5 58Q48 55.5 51.5 58Q50.5 61.5 48 61.5Q45.5 61.5 44.5 58Z', '#E98A9C'))],

  nazar: ['#1F5052', () =>
    yildizlar([[14, 22, 5], [84, 34, 5], [16, 78, 4], [80, 80, 5]], '#F0CE5E') +
    don([-7, 7, -7], 48, 2, 3.6,
      cizgi('M48 -2V18', 3.4, pirinc) + duz(elips(48, 14, 4.5), '#F0CE5E') +
      hacim(elips(48, 53, 34), '#1B4FA8') + hacim(elips(48, 53, 25), '#F7FAFF', -3, -3) + hacim(elips(48, 53, 17), '#5BB8E8', -3, -3) +
      kay(['-5 0', '-5 0', '5 0', '5 0', '0 3', '-5 0'], 5.5, duz(elips(48, 53, 8.5), '#10182E') + duz(elips(45, 49.5, 2.8), '#fff')) +
      sol([0.35, 0.8, 0.35], 2.8, cizgi('M24 40Q30 27 42 23.5', 4.5, '#A9CDF5'), 0, 0.7))],

  robot: ['#3A4A5C', () =>
    sol([0.15, 0.5, 0.15], 1.6, duz(elips(48, 10, 13), '#FF7A5C'), 0, 0.35) +
    cizgi('M48 14V25', 3.6, '#A9B8C4') + sol([0.4, 1, 0.4], 1.6, duz(elips(48, 10, 5), '#FF7A5C'), 0, 1) +
    hacim('M14 100C15 86 28 80 48 80C68 80 81 86 82 100Z', '#7C93A6') + duz('M41 74H55V82H41Z', '#51677A') +
    don([-3, 3, -3], 48, 76, 4,
      ciftHacim('M18 42Q9 42 9 51Q9 60 18 60Z', '#51677A') +
      hacim('M30 24H66Q78 24 78 36V64Q78 76 66 76H30Q18 76 18 64V36Q18 24 30 24Z', '#A9BFCE') +
      hacim('M32 34H64Q70 34 70 40V54Q70 60 64 60H32Q26 60 26 54V40Q26 34 32 34Z', '#17262F', 3, 3) +
      kay(['-4 0', '4 0', '4 0', '-4 0', '-4 0'], 3.4, sol([1, 1, 1, 1, 0.1, 1], 3.4, duz(elips(39, 47, 5, 6) + elips(57, 47, 5, 6), '#6FF0DC') + duz(elips(37.5, 44.5, 1.6) + elips(55.5, 44.5, 1.6), '#fff'))) +
      cizgi('M38 68H58M43 65.5V70.5M48 65.5V70.5M53 65.5V70.5', 2, '#51677A') + duz(elips(24, 30, 1.8) + elips(72, 30, 1.8) + elips(24, 70, 1.8) + elips(72, 70, 1.8), '#6C8395'))],

  sanskedisi: [kiremit, () =>
    yildizlar([[14, 16, 5], [46, 8, 4], [10, 52, 4]], '#F8DC86') +
    don([0, -24, 0, -24, 0, 0], 74, 66, 2.6, hacim('M66 72C64 56 66 40 72 33Q79 25 86 32Q91 39 87 50C84 60 82 68 82 76Z', '#FBF3E2') + cizgi('M74.5 33V39M80 31.5V38', 2, '#C9B594') + duz(elips(78, 44, 4, 3.4), '#EFA5A0')) +
    hacim('M12 102C12 82 26 72 46 72C66 72 80 82 80 102Z', '#FBF3E2') +
    ciftHacim('M20 38L20 13L41 24Z', '#FBF3E2') + cift('M24.5 31L24.5 20L34 25Z', '#EFA5A0') +
    hacim('M18 46C17 30 30 21 48 21C66 21 79 30 78 46C78 62 65 72 48 72C31 72 18 62 18 46Z', '#FBF3E2') +
    duz('M56 21.6Q74 24 77.6 40Q66 40 60 32Q57 27 56 21.6Z', '#D98B4A') +
    cizgi('M31 46Q36.5 39.5 42 46M54 46Q59.5 39.5 65 46', 3) + duz('M44.5 52H51.5L48 56Z', '#C4504A') + cizgi('M48 56V58.5M41.5 58.5Q45 63 48 58.5Q51 63 54.5 58.5', 2.2) +
    cizgi('M20 50L10 48M20 56L10 58M76 50L85 48.5M76 56L85 58', 1.8, '#B49C78') + duz(elips(29, 54, 4, 2.8) + elips(67, 54, 4, 2.8), '#F2B7A8') +
    hacim('M26 69Q48 81 70 69L72 76Q48 89 24 76Z', '#B3362C') + don([-12, 12, -12], 48, 76, 1.3, hacim(elips(48, 84, 7), '#F0CE5E') + cizgi('M48 84V88M43 82H53', 1.8, '#8A6420'))],

  ahtapot: ['#17466B', () =>
    [[14, 0, 3], [82, 1.6, 4], [70, 3, 2.4], [24, 2.2, 2.2]].map(([x, gecikme, r]) => sol([0, 0.7, 0], 4.4, kay(['0 0', '3 -40', '0 -80'], 4.4, duz(elips(x, 92, r), '#9ED3EE'), gecikme), gecikme, 0)).join('') +
    [[20, 66, 'M34 62C22 64 12 72 15 82C17 90 28 90 28 83C28 79 23 79 22 82C22 74 32 74 40 70Z', 5], [32, 70, 'M38 66C28 74 28 90 38 93C46 95 48 86 42 84C40 84 38 86 39 88C34 84 40 76 47 70Z', -5]].map(([x, y, d, aci], i) =>
      don([-aci, aci, -aci], x + 14, y - 2, 2.8, hacim(d, '#9B4F96'), i * 0.7) + don([aci, -aci, aci], 82 - x, y - 2, 2.8, hacim(ayna(d), '#9B4F96'), i * 0.7 + 0.4)).join('') +
    kay(['0 1.5', '0 -2.5', '0 1.5'], 2.8,
      hacim('M20 42C20 22 32 10 48 10C64 10 76 22 76 42C76 54 71 60 68 68Q48 78 28 68C25 60 20 54 20 42Z', '#B765AE') +
      duz(elips(35, 22, 5, 3.4) + elips(27, 32, 2.8) + elips(44, 16, 2.2), '#DDA0D3') +
      duz(elips(37, 46, 8, 9) + elips(59, 46, 8, 9), '#FBF3E2') + kay(['-2 0', '2 0', '2 1', '-2 0'], 3.8, duz(elips(38, 47.5, 4.2, 5.2) + elips(58, 47.5, 4.2, 5.2), MUREKKEP) + duz(elips(36.4, 45, 1.5) + elips(56.4, 45, 1.5), '#fff')) +
      kapak(11, 46, 9, '#B765AE') + cizgi('M42 60Q48 65 54 60', 2.4, '#5E2459') + duz(elips(27, 57, 3.6, 2.6) + elips(69, 57, 3.6, 2.6), '#E58FB2'))],

  astronot: ['#141B33', () =>
    yildizlar([[10, 14, 4], [30, 8, 3], [86, 44, 4], [8, 46, 3], [88, 80, 3.4], [66, 10, 3]]) +
    kay(['0 0', '-3 3', '0 0'], 6, hacim(elips(82, 18, 9.5), '#D98B4A') + cizgi('M68.5 22.5Q82 27 95 13', 3, '#F0CE5E')) +
    don([-4, 4, -4], 48, 96, 5,
      hacim('M8 102C10 84 26 74 48 74C70 74 86 84 88 102Z', '#EDEFF4') + hacim('M36 84H60V96H36Z', '#8FA3B8') + sol([1, 0.25, 1], 1.4, duz(elips(42, 90, 2.4), '#FF7A5C')) + duz(elips(48, 90, 2.4), '#F0CE5E') + duz(elips(54, 90, 2.4), '#6FF0DC') +
      ciftHacim('M18 40Q9 40 9 49Q9 58 18 58Z', '#C4622F') + hacim(elips(48, 47, 32, 31), '#EDEFF4') + hacim(elips(48, 48, 24.5, 22), '#1C2C52', 3, 3) +
      buyut(0.8, hacim(elips(48, 50, 17, 20), '#E2AC82') + duz('M30 46C30 32 38 26 48 26C58 26 66 32 66 46Q58 34 48 36Q38 34 30 46Z', '#4A2A1D') + gozler(7, 50, 2.8) + cizgi('M41.5 59Q48 65 54.5 59', 2.4, '#7A2E24') + kapak(7, 50, 3.6, '#E2AC82'), 48, 50) +
      kay(['-6 0', '8 2', '8 2', '-6 0'], 5, sol([0.55, 0.2, 0.2, 0.55], 5, cizgi('M32 42Q36 32 45 29.5', 4, '#fff'))))],

  anka: ['#4A1522', () =>
    sol([0.35, 0.7, 0.35], 2, duz(elips(48, 52, 40), '#7E2526'), 0, 0.55) +
    [[14, 0], [80, 1.1], [66, 2.1], [28, 1.6]].map(([x, gecikme], i) => sol([0, 1, 0], 3, kay(['0 0', `${i % 2 ? 5 : -5} -44`, '0 -88'], 3, duz(elips(x, 94, 1.9), '#FFC94D'), gecikme), gecikme, 0)).join('') +
    [['M40 58C28 40 14 34 4 18C2 40 6 56 18 68C24 74 34 76 42 74Z', '#C43A22'], ['M41 60C32 48 20 44 11 31C11 48 16 60 25 67C31 72 36 73 42 72Z', '#EE7A2C'], ['M42 63C35 55 27 53 20 44C21 56 25 64 32 69Z', '#FFC94D']].map(([d, renk]) =>
      don([10, -12, 10], 42, 66, 1.5, hacim(d, renk)) + don([-10, 12, -10], 54, 66, 1.5, hacim(ayna(d), renk))).join('') +
    hacim('M32 100C30 78 36 62 48 60C60 62 66 78 64 100Z', '#D9482A') + duz('M40 100C39 84 43 74 48 73C53 74 57 84 56 100Z', '#FFB03A') +
    buyu(['1 1', '.92 1.16', '1.05 .94', '1 1'], 48, 28, 0.9, hacim('M36 32C28 22 32 10 28 4C40 8 42 14 43 18C43 10 48 4 50 -2C55 6 54 13 54 18C58 14 62 12 68 9C63 17 68 24 60 32Z', '#FF9A2E') + duz('M41 31C38 24 41 19 41 15C46 19 47 22 48 16C51 19 51 23 53 20C54 24 58 26 55 31Z', '#FFE07A')) +
    hacim('M31 44C31 32 38 25 48 25C58 25 65 32 65 44C65 56 58 65 48 65C38 65 31 56 31 44Z', '#E8582C') + cift('M33 47C33 39 39 37 45 41C46 47 41 53 36 53Q33 51 33 47Z', '#FFD87A') +
    gozler(8.5, 45, 3.2) + kapak(8.5, 45, 4, '#FFD87A') + cizgi('M34.5 38.5L43 41.5M61.5 38.5L53 41.5', 2.6, '#7E1E1A') + hacim('M42.5 50H53.5Q53 60 48 64Q43 60 42.5 50Z', '#F0CE5E') + cizgi('M43.5 54.5Q48 57 52.5 54.5', 1.6, '#8A5A18')],

  ejder: ['#1C2F2B', () =>
    sol([0.2, 0.55, 0.2], 2.4, duz(elips(48, 84, 40, 24), '#7E3B1E'), 0, 0.35) +
    don([-3, 3, -3], 48, 90, 3.4,
      ciftHacim('M26 60C12 52 6 36 2 34C10 32 14 34 17 36C16 30 14 26 13 22C24 26 32 38 34 50Z', '#1F6B52') +
      hacim('M28 102C27 84 34 70 48 70C62 70 69 84 68 102Z', '#2F8F68') + duz('M38 102C38 88 42 78 48 78C54 78 58 88 58 102Z', '#E8D48A') + cizgi('M39.5 88H56.5M38.5 95H57.5', 1.8, '#B89B4C') +
      ciftHacim('M34 28C28 22 27 12 31 3C36 8 41 14 43 24Z', '#E8D48A') +
      duz('M44 22L48 9L52 22Z', '#E3603A') +
      hacim('M24 44C24 28 34 20 48 20C62 20 72 28 72 44C72 52 68 56 66 62C64 72 57 77 48 77C39 77 32 72 30 62C28 56 24 52 24 44Z', '#3FAE7C') +
      ciftHacim('M26 42L12 38L18 47L11 53L27 55Z', '#1F6B52') + duz(elips(48, 27, 2.4) + elips(41, 29, 1.8) + elips(55, 29, 1.8), '#2A8560') +
      hacim('M31 60C31 54 39 52 48 52C57 52 65 54 65 60C65 70 58 76 48 76C38 76 31 70 31 60Z', '#7FD3A0') +
      duz(elips(37, 41, 6.4, 7) + elips(59, 41, 6.4, 7), '#FFE07A') + duz(elips(38, 42, 2.2, 5.4) + elips(58, 42, 2.2, 5.4), MUREKKEP) + kapak(11, 41, 7.2, '#3FAE7C') +
      cizgi('M29 34.5L43 36M67 34.5L53 36', 3, '#1F6B52') + duz(elips(42, 59, 2.2, 1.8) + elips(54, 59, 2.2, 1.8), '#1F5B44')) +
    // Ateş ağızdan çıkar, büyür ve söner.
    sol([0, 1, 1, 0.8, 0, 0, 0], 3.4, buyu(['.3 .2', '1 1', '1.1 1.05', '1 1.15', '1.1 1.2', '.3 .2', '.3 .2'], 48, 67, 3.4,
      duz('M40 67C32 74 26 84 30 98H66C70 84 64 74 56 67Q48 72 40 67Z', '#E3522A') + duz('M42 68C37 76 34 84 37 98H59C62 84 59 76 54 68Q48 72 42 68Z', '#FFA033') + duz('M44.5 69C42 77 41 86 43 98H53C55 86 54 77 51.5 69Q48 71 44.5 69Z', '#FFE58A')), 0, 0) +
    cizgi('M40 67Q48 72 56 67', 2.4, '#1F5B44') + duz('M42 68L44 72L46 69.4ZM50 69.4L52 72L54 68Z', '#fff')],
  panda: ['#5C7F4A', () =>
    [[10, '#7FA35F', 0], [84, '#8DB36B', 0.8], [22, '#6E9452', 1.5]].map(([x, renk, gecikme], i) =>
      don([-2, 2, -2], x, 96, 4, cizgi(`M${x} 98V${4 + i * 7}`, 5, renk) + cizgi(`M${x - 2.5} ${34 + i * 9}H${x + 2.5}M${x - 2.5} ${62 + i * 5}H${x + 2.5}`, 1.8, '#3F5C33') +
        duz(`M${x} ${30 + i * 8}Q${x + 12} ${20 + i * 8} ${x + 15} ${31 + i * 8}Q${x + 7} ${36 + i * 8} ${x} ${30 + i * 8}Z`, renk), gecikme)).join('') +
    kay(['0 1', '0 -1.5', '0 1'], 3.4,
      hacim('M16 102C16 82 30 72 48 72C66 72 80 82 80 102Z', '#2F2B33') + duz('M30 102C30 88 38 80 48 80C58 80 66 88 66 102Z', '#F7F3EA') +
      don([-5, 3, -5], 27, 27, 3.4, hacim(elips(25, 23, 10.5), '#2F2B33') + duz(elips(25.5, 24, 5), '#5A4F5C')) + don([5, -3, 5], 69, 27, 3.4, hacim(elips(71, 23, 10.5), '#2F2B33') + duz(elips(70.5, 24, 5), '#5A4F5C')) +
      hacim('M18 47C18 28 31 18 48 18C65 18 78 28 78 47C78 65 65 75 48 75C31 75 18 65 18 47Z', '#F7F3EA') +
      cift('M41 41C42 34 34 32 29 38C24 44 24 54 30 55C36 56 41 49 41 41Z', '#2F2B33') +
      duz(elips(34.5, 45, 4.2, 4.6) + elips(61.5, 45, 4.2, 4.6), '#fff') + kay(['-.6 0', '1 .6', '1 .6', '-.6 0'], 4.4, duz(elips(35, 45.4, 2.6) + elips(61, 45.4, 2.6), MUREKKEP) + duz(elips(34, 44.3, 0.9) + elips(60, 44.3, 0.9), '#fff')) + kapak(13.5, 45, 5, '#2F2B33') +
      duz('M43.5 54.5Q48 51.5 52.5 54.5Q51.5 59 48 59.5Q44.5 59 43.5 54.5Z', '#2F2B33') + duz(elips(27, 60, 4, 2.6) + elips(69, 60, 4, 2.6), '#F2B8B0') +
      buyu(['1 1', '1 .55', '1 1', '1 .7', '1 1'], 48, 62, 1.5, duz('M43 61Q48 65 53 61Q52.5 67.5 48 67.5Q43.5 67.5 43 61Z', '#8A3B3A')) +
      // Bambu ağza gider gelir, el onu tutar.
      kay(['0 0', '-1.6 -.8', '0 0', '-1.6 -.8', '0 0'], 1.5,
        cizgi('M51 64L80 80', 5.6, '#7FA35F') + cizgi('M51 64L80 80', 2, '#A9CB82') + cizgi('M60.5 66.5L58 71M70.5 72L68 76.5', 1.8, '#4B6B3C') + duz('M76 76Q80 64 90 64Q90 74 78 79Z', '#8DB36B') +
        hacim(elips(67, 79, 9, 8), '#2F2B33')))],

  korsan: ['#1D4A66', () =>
    duz(elips(48, 40, 38), '#2B6584') +
    kay(['0 0', '-8 1.5', '0 0'], 4.2, duz('M-12 78Q-4 71 4 78T20 78T36 78T52 78T68 78T84 78T100 78T116 78V110H-12Z', '#123A52')) +
    don([-3.5, 3.5, -3.5], 48, 100, 4.2,
      hacim('M10 102C12 84 28 76 48 76C68 76 84 84 86 102Z', '#7E2526') + duz('M38 76L48 92L58 76Z', sedef) + cizgi('M22 86V102M74 86V102', 3, pirinc) +
      hacim(elips(27, 53, 4.4, 5.4), '#D9A273') + hacim(elips(69, 53, 4.4, 5.4), '#D9A273') +
      don([-14, 14, -14], 27, 58, 2.1, cizgi('M27 58C22 60 23 67 27 67C31 67 32 60 27 58', 2.2, '#F0CE5E')) +
      hacim('M28 44H68C69 58 65 70 48 76C31 70 27 58 28 44Z', '#E2AC82') +
      hacim('M28 57C29 72 38 82 48 86C58 82 67 72 68 57C64 61 60 60 56 60Q48 56 40 60C36 60 32 61 28 57Z', '#4A2A1D') + duz('M41.5 65Q48 69.5 54.5 65Q53 71 48 71Q43 71 41.5 65Z', '#8A2F2A') + duz('M43 65.6Q48 68.6 53 65.6L52.4 67.6Q48 69.4 43.6 67.6Z', '#fff') + duz('M49.6 67.6H52.4L52 69.6H50Z', '#F0CE5E') +
      cizgi('M48.5 50Q52 56 47 57', 2, '#A8673F') + duz(elips(58, 49, 2.9, 3.2), MUREKKEP) + duz(elips(57, 47.8, 0.9), '#fff') + kirp(duz(elips(58, 49, 4), '#E2AC82') + cizgi('M55 49.5H61', 2)) + cizgi('M53 43.5L62 42.5', 2.8, '#4A2A1D') +
      cizgi('M27 39L69 46', 2.2, '#241513') + duz('M31 44Q38 42.5 45 45.5Q45 55 38 55.5Q31.5 54 31 44Z', '#241513') +
      hacim('M12 40C16 22 30 24 34 14C40 10 56 10 62 14C66 24 80 22 84 40C70 33 60 36 48 36C36 36 26 33 12 40Z', '#241B22') + cizgi('M13.5 38.5C26 31.5 36 34.5 48 34.5C60 34.5 70 31.5 82.5 38.5', 2.4, pirinc) +
      duz(elips(48, 22, 6, 5.4), '#F7F3EA') + duz('M44.6 25H51.4V29.4H44.6Z', '#F7F3EA') + duz(elips(45.6, 22, 1.6, 1.9) + elips(50.4, 22, 1.6, 1.9), '#241B22') + cizgi('M46.9 27V29.4M49.1 27V29.4', 0.9, '#241B22')) +
    kay(['0 0', '7 -1.5', '0 0'], 4.2, duz('M-20 91Q-12 84 -4 91T12 91T28 91T44 91T60 91T76 91T92 91T108 91V112H-20Z', '#3E8DB0') + cizgi('M-20 91Q-12 84 -4 91T12 91T28 91T44 91T60 91T76 91T92 91T108 91', 2, '#BFE6F2'))],

  buyucu: ['#2A1E4F', () =>
    yildizlar([[12, 20, 5], [84, 16, 4], [88, 50, 3.4], [8, 54, 3.4], [22, 6, 2.8]], '#E9D7FF') +
    hacim('M10 102C12 84 28 74 48 74C68 74 84 84 86 102Z', '#5B3AA6') + duz(elips(22, 92, 1.6) + elips(72, 95, 1.6), '#F0CE5E') +
    hacim('M31 45H65C66 58 60 68 48 68C36 68 30 58 31 45Z', '#EBC09A') +
    don([-2.5, 2.5, -2.5], 48, 58, 3.6, hacim('M30 53C28 70 32 88 48 100C64 88 68 70 66 53C62 61 57 60 54 59Q48 56 42 59C39 60 34 61 30 53Z', '#EDEAF6') + cizgi('M40 68C40 78 43 86 48 92M56 68C56 78 53 86 48 92', 1.8, '#BFB6DC')) +
    duz('M44 63.5Q48 66.5 52 63.5Q51 67.5 48 67.5Q45 67.5 44 63.5Z', '#8A3B3A') + hacim(elips(48, 56.6, 3.8, 3.2), '#E0A680') +
    gozler(8, 51.4, 2.7) + kapak(8, 51.4, 3.8, '#EBC09A') + cizgi('M35.5 47.6Q40 44.4 44 47.6M52 47.6Q56 44.4 60.5 47.6', 2.8, '#EDEAF6') +
    don([-2, 2.5, -2], 48, 40, 3.6, buyut(0.93,
      hacim('M30 40C36 26 38 12 52 0C56 -3 64 0 68 8C62 5 58 7 58 12C60 24 63 32 66 40Z', '#6C46C4') + duz('M31.5 36C40 40 56 40 64.6 36L66 40.5C56 44.5 40 44.5 30 40.5Z', '#F0CE5E') +
      hacim('M14 41C24 36 36 40 48 40C60 40 72 36 82 41C74 49 60 48 48 48C36 48 22 49 14 41Z', '#4E2F93') +
      sol([0.5, 1, 0.5], 2, yildiz(46, 26, 5.4, '#FFE58A') + yildiz(55, 15, 3.4, '#FFE58A'), 0, 1), 48, -4)) +
    // Asanın ucundaki taş parlar, kıvılcımlar çevresinde döner.
    kay(['0 1', '0 -2.5', '0 1'], 2.6,
      cizgi('M82 100L79 66', 4.4, '#7A5230') + cizgi('M79 68C70 66 70 56 76 53M79 68C88 66 88 56 82 53', 3, '#7A5230') +
      sol([0.3, 0.75, 0.3], 1.8, duz(elips(79, 57, 13), '#6FF0DC'), 0, 0.45) + duz(elips(79, 57, 6.4), '#9BF7E8') + duz(elips(77, 55, 2.2), '#fff') +
      don([0, 180, 360], 79, 57, 5.2, yildiz(79, 43.5, 3.2, '#E9FFFA') + yildiz(91, 63.5, 2.6, '#E9FFFA') + yildiz(67, 63.5, 2.6, '#E9FFFA')))],

  aslan: ['#8A3A22', () =>
    don([-5, 5, -5], 48, 46, 5, duz('M48 46L40 -30H56ZM48 46L110 2L118 16ZM48 46L118 72L110 88ZM48 46L56 130H40ZM48 46L-14 90L-22 76ZM48 46L-22 20L-14 4Z', '#9C4A2C')) +
    hacim('M20 102C22 86 34 78 48 78C62 78 74 86 76 102Z', '#D9963E') +
    // Yele iki kattır, zıt yönde hafifçe savrulur.
    don([-4, 4, -4], 48, 48, 3.8, hacim(yele(40, 34, 13), '#7A3417')) + don([4, -4, 4], 48, 48, 3.8, hacim(yele(34, 28.5, 12), '#B8561F')) +
    kay(['0 .8', '0 -1.2', '0 .8'], 3.8,
      ciftHacim(elips(27, 29, 7.4), '#E0A14A') + cift(elips(27.6, 30, 3.8), '#8A4A24') +
      hacim('M25 45C25 30 35 23 48 23C61 23 71 30 71 45C71 58 63 70 48 70C33 70 25 58 25 45Z', '#EDB45A') +
      duz('M43 24H53L51 46H45Z', '#F6CF86') +
      hacim('M33 60C33 53 41 51 48 54C55 51 63 53 63 60C63 67 56 71 48 71C40 71 33 67 33 60Z', '#FBF0DA') + hacim('M41.5 50.5H54.5Q54 57 48 58.5Q42 57 41.5 50.5Z', '#6B2C1C') +
      cizgi('M48 58.5V62M48 62Q43 66.5 39 63M48 62Q53 66.5 57 63', 2.2) + duz(elips(39, 60, 1) + elips(42, 62.4, 0.9) + elips(57, 60, 1) + elips(54, 62.4, 0.9), '#B08A5A') +
      duz(elips(37.5, 43, 4.4, 4.8) + elips(58.5, 43, 4.4, 4.8), '#FFF3D0') + duz(elips(38, 43.4, 2.6, 3.4) + elips(58, 43.4, 2.6, 3.4), MUREKKEP) + duz(elips(37, 42, 0.9) + elips(57, 42, 0.9), '#fff') + kapak(10.5, 43, 5, '#EDB45A') + cizgi('M31.5 36.5L42 38.5M64.5 36.5L54 38.5', 3, '#8A4A24') +
      hacim('M31 23L28 5L38.5 13L48 2L57.5 13L68 5L65 23Q48 17.5 31 23Z', '#F0CE5E') + cizgi('M32 20Q48 14.6 64 20', 1.8, '#B07E22') + duz(elips(48, 12, 2.4), '#C43A22') + duz(elips(37.4, 15, 1.7) + elips(58.6, 15, 1.7), '#3E8DB0') + sol([0.2, 1, 0.2], 2.4, yildiz(57.5, 11, 5, '#fff') + yildiz(29, 6, 3.4, '#fff'), 0, 0.8))],
}

export const ozelKimlikler = Object.keys(cizimler)

export function ozelSvg(kimlik, hareket = true) {
  hareketli = hareket
  return portre(cizimler[kimlik])
}

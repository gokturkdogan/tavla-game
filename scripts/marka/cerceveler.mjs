// Altınla alınan şekilli avatar çerçeveleri. Avatar 100 birimlik dairedir, çizim çevresine 12 birim taşar.
// Çizimler durağandır: dönüş ve parıltı `avatar.module.css` içindedir, böylece azaltılmış harekette durur.
import { duz, elips } from './avatarlar.mjs'

const n = v => +v.toFixed(2)
/** Saat yönünde derece ve yarıçaptan nokta. 0 derece tepedir. */
const nokta = (aci, r) => `${n(r * Math.sin(aci * Math.PI / 180))} ${n(-r * Math.cos(aci * Math.PI / 180))}`
const cember = (r, w, renk) => `<circle r="${r}" fill="none" stroke="${renk}" stroke-width="${w}"/>`
const cizgi = (d, w, renk) => `<path d="${d}" fill="none" stroke="${renk}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
/** Tepede çizilen parçayı çember boyunca eşit aralıkla yineler. */
const tekrar = (adet, ic, kayma = 0) => {
  const id = `p${++sayac}`
  return `<defs><g id="${id}">${ic}</g></defs>` + Array.from({ length: adet }, (_, i) => `<use href="#${id}" transform="rotate(${n(i * 360 / adet + kayma)})"/>`).join('')
}
const gecis = (id, duraklar, yon = 'x1="0" y1="0" x2="1" y2="1"') =>
  `<linearGradient id="${id}" ${yon}>${duraklar.map(([konum, renk]) => `<stop offset="${konum}" stop-color="${renk}"/>`).join('')}</linearGradient>`
let sayac = 0

const yildiz = (x, y, r, renk) => duz(`M${x} ${n(y - r)}Q${x} ${y} ${n(x + r)} ${y}Q${x} ${y} ${x} ${n(y + r)}Q${x} ${y} ${n(x - r)} ${y}Q${x} ${y} ${x} ${n(y - r)}Z`, renk)

/** Tepeden görünen gül: dıştan içe koyulaşan yaprak katları. */
const gul = (y, r, [dis, orta, ic]) => {
  const kat = (adet, uzak, boy, renk, kayma) => Array.from({ length: adet }, (_, i) => {
    const a = (i * 360 / adet + kayma) * Math.PI / 180
    return elips(n(uzak * r * Math.sin(a)), n(y - uzak * r * Math.cos(a)), n(boy * r))
  }).map(d => duz(d, renk)).join('')
  return duz(elips(0.5, y + 0.6, r * 1.04), '#3A0F1B') + kat(5, 0.52, 0.52, dis, 0) + kat(5, 0.34, 0.42, orta, 36) + duz(elips(0, y, r * 0.4), ic) +
    cizgi(`M${n(-r * 0.24)} ${n(y + r * 0.02)}Q0 ${n(y - r * 0.36)} ${n(r * 0.22)} ${n(y - r * 0.02)}Q${n(r * 0.1)} ${n(y + r * 0.26)} ${n(-r * 0.06)} ${n(y + r * 0.08)}`, r * 0.13, dis)
}

/** Yuvarlak kesim taş: taç, yan yüzler ve parlayan tabla. */
const pirlanta = (y, r) => {
  const kose = Array.from({ length: 8 }, (_, i) => [Math.sin((i * 45 + 22.5) * Math.PI / 180), -Math.cos((i * 45 + 22.5) * Math.PI / 180)])
  const ton = ['#FFFFFF', '#BFE4F7', '#8CC3E6', '#6FA9D6', '#9CC9EA', '#D6F0FC', '#FFFFFF', '#E9F8FF']
  const at = ([x, dy], k) => `${n(x * r * k)} ${n(y + dy * r * k)}`
  return duz(elips(0, y, r * 1.2), '#7C8DA3') + duz(elips(-r * 0.06, y - r * 0.08, r * 1.12), '#E8EEF5') +
    kose.map((k, i) => duz(`M${at(k, 1)}L${at(kose[(i + 1) % 8], 1)}L${at(kose[(i + 1) % 8], 0.52)}L${at(k, 0.52)}Z`, ton[i])).join('') +
    duz(`M${kose.map(k => at(k, 0.54)).join('L')}Z`, '#DDF3FE') + duz(`M${at(kose[5], 0.5)}L${at(kose[6], 0.5)}L${at(kose[7], 0.5)}L${n(-r * 0.1)} ${n(y + r * 0.1)}Z`, '#FFFFFF')
}

const zikzak = (adet, ic, dis, kayma = 0) =>
  `M${Array.from({ length: adet * 2 }, (_, i) => nokta(i * 180 / adet + kayma + (i % 2 ? 2.4 : 0), i % 2 ? dis - (i % 3) * 0.9 : ic + (i % 5) * 0.5)).join('L')}Z`

/** İçten dışa açılan sarmal kol. */
const kol = (bas, son, ic, dis) => `M${Array.from({ length: 13 }, (_, i) => nokta(bas + (son - bas) * i / 12, ic + (dis - ic) * i / 12)).join('L')}`

const cizimler = {
  // İnce gümüş telden örülmüş çift sarmal.
  'cerceve-telkari': () =>
    cember(55, 9.6, '#27313D') + cember(50.4, 1.5, '#F4F8FC') + cember(59.8, 1.5, '#C3CEDA') +
    tekrar(14, cizgi('M-11 -52.3C-7 -59.6 0.6 -59 0.4 -55.4C0.2 -52.8 -3.8 -53 -3.4 -55.4', 1.25, '#E6EDF5') + cizgi('M11.6 -56.8C7 -50.4 1.6 -51.4 3 -54.4', 1.05, '#A9B7C6') + duz(elips(-6.6, -53.6, 0.9), '#FFFFFF')) +
    tekrar(14, duz(elips(0, -60.2, 1.7), '#8796A8') + duz(elips(-0.3, -60.5, 1.2), '#FFFFFF')),

  // Tepede açık kalan iki altın dal, altta kurdele.
  'cerceve-defne': () => {
    const yaprak = 'M0 0C-3.6 -3 -4 -9 0 -13.4C4 -9 3.6 -3 0 0Z'
    const dal = Array.from({ length: 9 }, (_, i) => {
      const aci = 168 - i * 17.6
      const boy = n(1.06 - i * 0.035)
      const parca = (r, egim, renk) => {
        const [x, y] = nokta(aci, r).split(' ')
        return `<g transform="translate(${x} ${y}) rotate(${n(aci - 90 + egim)}) scale(${boy})">${duz(yaprak, renk)}${cizgi('M0 -1.6V-10', 0.7, '#8A5F1C')}</g>`
      }
      const [mx, my] = nokta(aci - 9, 59.6).split(' ').map(Number)
      return parca(53.6, -36, i % 2 ? '#C8963A' : '#DDAE4E') + parca(54.4, 30, i % 2 ? '#F6DC92' : '#EFCB72') + (i % 3 === 1 ? duz(elips(mx, my, 1.7), '#B23A2E') + duz(elips(n(mx - 0.5), n(my - 0.5), 0.5), '#FFD9C8') : '')
    }).join('')
    const taraf = `${cizgi(`M${nokta(176, 54)}A54 54 0 0 0 ${nokta(20, 54)}`, 1.8, '#9A6C22')}${dal}`
    return cember(50.6, 1.6, '#5A3B14') + taraf + `<g transform="scale(-1 1)">${taraf}</g>` +
      duz('M-2 53L-11 48.6V59.4ZM2 53L11 48.6V59.4Z', '#B23A2E') + duz('M-2.6 55L-7 61.6L-2 60L0 55L2 60L7 61.6L2.6 55Z', '#8E2A22') + duz(elips(0, 54, 3), '#D9573F')
  },

  // İznik: beyaz sır üstüne kobalt lale, firuze yaprak, mercan karanfil.
  'cerceve-cini': () =>
    cember(55, 11.4, '#F6F4EC') + cember(49.6, 1.8, '#173F8A') + cember(60.4, 1.8, '#173F8A') +
    tekrar(10, cizgi('M-17 -55.6C-12 -60 -8 -51 -4.4 -53', 1, '#1E9AA8') +
      duz('M0 -51C-3.6 -52 -4.6 -55 -3.8 -59.2L-1.8 -57L0 -60L1.8 -57L3.8 -59.2C4.6 -55 3.6 -52 0 -51Z', '#1F4FA8') + duz('M0 -52.4C-1.2 -53.6 -1.2 -55.6 0 -57.4C1.2 -55.6 1.2 -53.6 0 -52.4Z', '#F6F4EC') +
      duz('M-1 -51.4C-4 -50.4 -6.4 -51.6 -8 -54C-5 -54.6 -2.4 -53.6 -1 -51.4ZM1 -51.4C4 -50.4 6.4 -51.6 8 -54C5 -54.6 2.4 -53.6 1 -51.4Z', '#1E9AA8')) +
    tekrar(10, [0, 72, 144, 216, 288].map(a => duz(elips(n(1.7 * Math.sin(a * Math.PI / 180)), n(-56.2 - 1.7 * Math.cos(a * Math.PI / 180)), 1.35), '#D8432E')).join('') + duz(elips(0, -56.2, 1), '#F6D27A'), 18),

  // Birbirini kovalayan dalgalar, tepeleri köpüklü.
  'cerceve-dalga': () => {
    const dalga = 'M-19 -50C-11 -50 -9 -61.6 1.4 -61.8C7 -61.6 8.8 -57 5.6 -54.8C6 -57.4 3.4 -58.4 1.6 -56.8C-0.8 -54.6 2.4 -50.6 9 -49.6L8 -46.4H-19Z'
    return cember(50, 5, '#0F4C75') +
      `<g transform="rotate(18)">${tekrar(10, `<g transform="translate(0 1.6)">${duz(dalga, '#14679A')}</g>`)}</g>` +
      tekrar(10, duz(dalga, '#3FB2DC') + cizgi('M-15 -51.6C-9 -52.6 -7.4 -60.4 1.4 -60.8C5.6 -60.6 7 -57.4 5.8 -56', 1.5, '#F2FCFF') + cizgi('M-11 -50C-6.6 -51 -5 -55.6 -1.6 -57.4', 1, '#9BE2F5') + duz(elips(8.4, -58.6, 1) + elips(10.6, -55.8, 0.7), '#F2FCFF')) +
      cember(48.4, 1.6, '#BDEBF8')
  },

  // Sarmaşık üstünde açmış güller ve tomurcuklar.
  'cerceve-gul': () => {
    const yaprak = 'M0 -54C3 -59.6 8.6 -61 13 -58.6C11 -53.4 5.4 -51.4 0 -54Z'
    return cember(53.4, 2.2, '#2E5B34') + cember(52.6, 0.9, '#6FA35A') +
      tekrar(8, duz(yaprak, '#3F7D45') + cizgi('M1 -54.4Q6 -56.4 11 -58', 0.7, '#A6CF86') + `<g transform="scale(-1 1)">${duz(yaprak, '#55965A')}${cizgi('M1 -54.4Q6 -56.4 11 -58', 0.7, '#A6CF86')}</g>`) +
      tekrar(8, duz('M-2.6 -50C-7 -48.6 -9.4 -50 -10.6 -52.6C-7 -53.4 -4 -52.6 -2.6 -50Z', '#55965A')) +
      tekrar(4, gul(-54, 7.6, ['#D93A5B', '#B3213F', '#7C1029'])) + tekrar(4, gul(-54.4, 5.6, ['#F7A8B8', '#EA7F97', '#C24A68']), 45)
  },

  // Çember boyunca atlayan elektrik, dört yanda çakan şimşek.
  'cerceve-simsek': () => {
    const simsek = 'M0.6 -61.8L-6.4 -52.4H-1.4L-4.4 -43.2L7 -55H1.8L6.4 -61.8Z'
    return cember(51, 2.6, '#3B2A86') + cizgi(zikzak(20, 50, 58.6), 4.2, '#6B4DFF66') + cizgi(zikzak(20, 50, 58.6), 1.9, '#A99BFF') + cizgi(zikzak(17, 50.4, 57, 7), 1.1, '#F1EEFF') +
      tekrar(4, `<path d="${simsek}" fill="#FFD84A" stroke="#3B2A86" stroke-width="2.6" stroke-linejoin="round" paint-order="stroke"/>` + duz('M1.4 -60.2L-3.6 -53.6H-0.4L3.4 -60.2Z', '#FFF6C8'), 45)
  },

  // Sarmal kollar, yıldızlar ve halkalı gezegen.
  'cerceve-galaksi': () =>
    `<defs>${gecis('uzay', [[0, '#2A1B6B'], [0.5, '#7A2E9E'], [1, '#133A7C']])}${gecis('kol', [[0, '#FF8AD8'], [0.5, '#B79BFF'], [1, '#62E4FF']])}</defs>` + cember(55, 11, 'url(#uzay)') +
    tekrar(3, cizgi(kol(0, 96, 51.4, 58.4), 3.2, 'url(#kol)') + cizgi(kol(16, 86, 53.6, 58.6), 0.9, '#FFFFFF')) +
    [[18, 57.6, 2.6], [47, 52.4, 1.8], [73, 54, 2.2], [104, 52.6, 2.8], [139, 57.8, 2.4], [168, 52.2, 1.8], [196, 54.6, 2.6], [226, 52, 2], [259, 57.6, 2.6], [288, 53, 1.8], [340, 53, 2.4]].map(([a, r, b]) => yildiz(...nokta(a, r).split(' ').map(Number), b, '#FFF7DC')).join('') +
    [[32, 59], [60, 58.6], [88, 51], [120, 55], [152, 54], [182, 58.6], [211, 58], [243, 54.6], [274, 51.4], [300, 59], [328, 58.6], [6, 53]].map(([a, r]) => duz(elips(...nokta(a, r).split(' ').map(Number), 0.7), '#E3D8FF')).join('') +
    `<g transform="rotate(312)">${duz(elips(0, -55.4, 5.4), '#E08A4A') + duz(elips(-1.4, -56.8, 2.6), '#F6BE7C')}<g transform="rotate(-18 0 -55.4)">${cizgi('M-9 -55.4C-9 -52.4 9 -52.4 9 -55.4', 1.7, '#FFE3A6')}</g></g>` +
    `<g transform="rotate(128)">${duz(elips(0, -55, 3.2), '#4FC3E8') + duz(elips(-0.9, -55.9, 1.3), '#C6F3FF')}</g>`,

  // Platin yuvada pırlantalar.
  'cerceve-elmas': () =>
    `<defs>${gecis('platin', [[0, '#FFFFFF'], [0.35, '#A9B8CA'], [0.6, '#EFF4FA'], [1, '#7D8EA5']])}</defs>` + cember(54, 5.4, '#4A5A70') + cember(54, 3.8, 'url(#platin)') +
    [24, 45, 66].map(aci => tekrar(4, pirlanta(-54, aci === 45 ? 4.4 : 3.4), aci)).join('') + tekrar(4, pirlanta(-54.4, 6.4)) + tekrar(4, yildiz(3.2, -58.4, 3.4, '#FFFFFF')),
}

export const cerceveKimlikleri = Object.keys(cizimler)

export function cerceveSvg(kimlik) {
  sayac = 0
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-62 -62 124 124">${cizimler[kimlik]()}</svg>\n`
}

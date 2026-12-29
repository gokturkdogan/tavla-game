// Maçta gönderilen 10 hareketli ifadenin özgün vektör çizimi. Zemin saydamdır, konuşma balonunda ve seçim listesinde görünür.
// Her birinin azaltılmış hareket için aynı çizimden üretilen durağan eşi vardır.
import { buyut, cizgi, duz, elips, gozler, hacim, MUREKKEP, portre } from './avatarlar.mjs'
import { buyu, don, hareketiAc, kay, sol, yildiz } from './hareket.mjs'

const [SARI, KOYU_SARI, AGIZ, DIL, YAS, KALP] = ['#F9CB45', '#EDAF2E', '#7A2E24', '#E4645A', '#6DC1EE', '#E2453F']
const n = v => +v.toFixed(2)

/** Bütün yüzlerin ortak topu: üstten ışık, altta sıcak gölge. */
const top = (renk = SARI, isik = '#FFE795') =>
  hacim(elips(48, 50, 37), renk, -4, -5) + duz('M19 41Q22 23 41 17.5Q45 17 43 19.5Q29 26 23.5 41Q21 45 19 41Z', isik)
const yanak = (renk = '#F08A5D') => `<g opacity=".55">${duz(elips(22.5, 57, 5.5, 3.8) + elips(73.5, 57, 5.5, 3.8), renk)}</g>`
const damla = (x, y, r) => {
  const p = (dx, dy) => `${n(x + dx * r)} ${n(y + dy * r)}`
  return `M${p(0, -1.7)}C${p(0.45, -0.9)} ${p(1, -0.35)} ${p(1, 0.2)}C${p(1, 0.75)} ${p(0.55, 1)} ${p(0, 1)}C${p(-0.55, 1)} ${p(-1, 0.75)} ${p(-1, 0.2)}C${p(-1, -0.35)} ${p(-0.45, -0.9)} ${p(0, -1.7)}Z`
}
const kalp = (x, y, r) => {
  const p = (dx, dy) => `${n(x + dx * r)} ${n(y + dy * r)}`
  return `M${p(0, 1)}C${p(-0.5, 0.55)} ${p(-1.1, 0.15)} ${p(-1.1, -0.35)}C${p(-1.1, -0.8)} ${p(-0.75, -0.95)} ${p(-0.52, -0.95)}C${p(-0.25, -0.95)} ${p(-0.06, -0.75)} ${p(0, -0.5)}` +
    `C${p(0.06, -0.75)} ${p(0.25, -0.95)} ${p(0.52, -0.95)}C${p(0.75, -0.95)} ${p(1.1, -0.8)} ${p(1.1, -0.35)}C${p(1.1, 0.15)} ${p(0.5, 0.55)} ${p(0, 1)}Z`
}
/** Açık ağız: diş, dil ve iç gölge. */
const gulus = (y, en, boy) => duz(`M${48 - en} ${y}H${48 + en}Q${48 + en - 1} ${y + boy} 48 ${y + boy}Q${48 - en + 1} ${y + boy} ${48 - en} ${y}Z`, AGIZ) +
  duz(`M${48 - en + 2.4} ${y}H${48 + en - 2.4}L${48 + en - 4} ${n(y + boy * 0.26)}H${48 - en + 4}Z`, '#fff') +
  duz(`M${n(48 - en * 0.62)} ${n(y + boy * 0.78)}Q${n(48 - en * 0.3)} ${n(y + boy * 0.5)} 48 ${n(y + boy * 0.64)}Q${n(48 + en * 0.3)} ${n(y + boy * 0.5)} ${n(48 + en * 0.62)} ${n(y + boy * 0.78)}Q${n(48 + en * 0.34)} ${y + boy} 48 ${y + boy}Q${n(48 - en * 0.34)} ${y + boy} ${n(48 - en * 0.62)} ${n(y + boy * 0.78)}Z`, DIL)

/** Yukarı bakan açık el: dört parmak, başparmak ve kol ağzı. */
const el = kol => {
  const parmak = (x, y) => hacim(`M${x - 4.2} 58V${y + 4.2}C${x - 4.2} ${y - 1.4} ${x + 4.2} ${y - 1.4} ${x + 4.2} ${y + 4.2}V58Z`, SARI, -1.6, -2)
  return hacim('M33 78H63V94Q48 98 33 94Z', kol) + parmak(36, 27) + parmak(44, 21) + parmak(52, 22) + parmak(60, 28) +
    hacim('M31.6 47H64.4V68C64.4 77 58 81 48 81C38 81 31.6 77 31.6 68Z', SARI, -3, -4) +
    hacim('M31.8 66C26 61 21 53 19.4 47.5C18.6 42.5 24.6 40.6 27 45C29.5 50 34 54 39 57Z', SARI, -2, -2)
}

const cizimler = {
  kahkaha: () =>
    don([-8, 8, -8], 48, 52, 0.9, kay(['0 1.5', '0 -2.5', '0 1.5'], 0.45,
      top() + yanak() + cizgi('M25 45Q32.5 33.5 40 45M56 45Q63.5 33.5 71 45', 4.2) +
      buyu(['1 1', '1 .84', '1 1'], 48, 53, 0.45, gulus(53, 21, 24)))) +
    [[17, -9, 0], [79, 9, 0.45]].map(([x, yon, gecikme]) =>
      sol([0, 1, 1, 0], 0.9, kay(['0 0', `${yon * 0.6} 5`, `${yon} 20`], 0.9, duz(damla(x, 52, 5.4), YAS) + duz(elips(x - 1.6, 53, 1.3), '#DDF3FF'), gecikme), gecikme, 1)).join(''),

  uzgun: () =>
    don([-3, 3, -3], 48, 84, 2.8,
      top() + yanak() + kay(['0 0', '0 -2', '0 0'], 1.4, cizgi('M23 38.5Q31 37 37.5 30.5M73 38.5Q65 37 58.5 30.5', 3.8)) +
      gozler(15, 47, 6.6) + duz(elips(35, 50.5, 1.6) + elips(65, 50.5, 1.6), '#fff') +
      buyu(['1 1', '.86 1.12', '1 1'], 48, 72, 0.7, cizgi('M36 74Q48 61 60 74', 4.2)) +
      [[28.5, 0], [67.5, 0.9]].map(([x, gecikme]) => sol([0, 1, 1, 0], 1.8, kay(['0 0', '0 8', '0 26'], 1.8, duz(damla(x, 61, 5), YAS) + duz(elips(x - 1.5, 62, 1.2), '#DDF3FF'), gecikme), gecikme, 1)).join('')),

  kizgin: () =>
    [[14, -6, 0], [82, 6, 0.6]].map(([x, yon, gecikme]) =>
      sol([0, 0.95, 0], 1.2, kay(['0 0', `${yon * 0.6} -9`, `${yon} -18`], 1.2, duz(elips(x, 26, 6.4) + elips(x + yon * 0.5, 21, 5) + elips(x - yon * 0.35, 20.5, 4.4), '#B9C7CF'), gecikme), gecikme, 0.9)).join('') +
    kay(['-1.4 0', '1.4 .6', '-1.4 0'], 0.16,
      top('#EC6243', '#FFA483') + sol([0, 0.5, 0], 1.2, duz(elips(48, 30, 28, 14), '#B3281E'), 0, 0.25) +
      gozler(14, 49, 5.2) + kay(['0 0', '0 2.4', '0 0'], 0.6, cizgi('M21 34.5L42 44M75 34.5L54 44', 6)) +
      hacim('M35 62H61Q68 62 68 68.5Q68 75 61 75H35Q28 75 28 68.5Q28 62 35 62Z', '#fff', -1.5, -1.5) +
      cizgi('M28.5 68.5H67.5M38 62V75M48 62V75M58 62V75', 1.8, '#8C4A3C') + cizgi('M35 62H61Q68 62 68 68.5Q68 75 61 75H35Q28 75 28 68.5Q28 62 35 62Z', 2.6)),

  havali: () =>
    don([-5, 4, -5], 48, 86, 2.4,
      top() + yanak() + cizgi('M35 67Q51 77 63 63', 4.2) + cizgi('M61 60.5Q65 61 66 65', 3) +
      gozler(15, 44, 4.6) +
      // Gözlük burnun ucuna iner, göz kırpar gibi bakar ve yerine çıkar.
      kay(['0 0', '0 0', '0 0', '0 10', '0 10', '0 0', '0 0'], 4.8,
        cizgi('M12 38L22 37M84 38L74 37M44 38Q48 34.5 52 38', 4, '#171D27') +
        hacim('M17.5 34Q31 31 45 35Q46 52 32.5 53.5Q19 54 17.5 34Z', '#222C3B', -2, -2) + hacim('M51 35Q65 31 78.5 34Q77 54 63.5 53.5Q50 52 51 35Z', '#222C3B', -2, -2) +
        sol([0.35, 1, 0.35], 2.4, cizgi('M23 46L31 37M28.5 47.5L36 39M57 46L65 37M62.5 47.5L70 39', 2.6, '#8FB6D9'), 0, 0.8))) +
    sol([0, 1, 0], 2.4, buyu(['.4 .4', '1.1 1.1', '.4 .4'], 82, 20, 2.4, yildiz(82, 20, 10, '#F9CB45')), 0, 1),

  sevgi: () =>
    don([-4, 4, -4], 48, 60, 1.8,
      top() + yanak() + gulus(59, 16, 17) +
      [32, 64].map(x => buyu(['1 1', '1.28 1.28', '1 1', '1.18 1.18', '1 1'], x, 42, 1.2, hacim(kalp(x, 42, 11), KALP, -2, -2.5) + duz(elips(x - 5.4, 37.5, 2.6, 2), '#FFB3AC'))).join('')) +
    [[12, 24, 5.5, 0], [85, 20, 6.5, 0.8], [76, 8, 4, 1.5]].map(([x, y, r, gecikme]) =>
      sol([0, 1, 0], 2.2, kay(['0 14', '-2 3', '2 -8'], 2.2, duz(kalp(x, y, r), KALP), gecikme), gecikme, 0.95)).join(''),

  saskin: () =>
    sol([0, 1, 0], 1.4, cizgi('M48 2V8M21 9L25 14.5M75 9L71 14.5', 3.6, '#F9CB45'), 0, 1) +
    buyu(['1 1', '1.05 .95', '.96 1.05', '1 1'], 48, 88, 1.4,
      top() + yanak() + kay(['0 1', '0 -4', '0 1'], 1.4, cizgi('M23 30Q31 22.5 39 28M73 30Q65 22.5 57 28', 3.8)) +
      [32.5, 63.5].map(x => buyu(['1 1', '1.16 1.2', '1 1'], x, 44, 1.4, hacim(elips(x, 44, 9, 10), '#fff', -1.5, -2) + cizgi(elips(x, 44, 9, 10), 2.2) + duz(elips(x, 44.5, 3.6), MUREKKEP) + duz(elips(x - 1.2, 43, 1.1), '#fff'))).join('') +
      buyu(['.85 .75', '1.1 1.2', '.85 .75'], 48, 70, 1.4, duz(elips(48, 70, 8.5, 10), AGIZ) + duz('M41.4 74.5Q48 68.5 54.6 74.5Q52.6 80 48 80Q43.4 80 41.4 74.5Z', DIL))),

  dusunceli: () =>
    don([-3, 4, -3], 48, 86, 3.6,
      top() + yanak() + cizgi('M23 33Q30 25 39 30', 3.8) + kay(['0 0', '0 -3', '0 0'], 3.6, cizgi('M57 35.5Q65 32.5 73 36.5', 3.8)) +
      duz(elips(32.5, 45, 7.6, 8.4) + elips(63.5, 45, 7.6, 8.4), '#fff') +
      kay(['2.4 -2.6', '2.4 -2.6', '-2.4 -2.6', '-2.4 -2.6', '2.4 -2.6'], 3.6, duz(elips(32.5, 45, 4.2) + elips(63.5, 45, 4.2), MUREKKEP) + duz(elips(31.2, 43.5, 1.2) + elips(62.2, 43.5, 1.2), '#fff')) +
      cizgi('M41 65.5Q50 60.5 59 64.5', 4)) +
    kay(['0 0', '0 -2.6', '0 0'], 0.9,
      hacim('M27 73C35 67 45 68.5 54 71C59 72.6 58 78.6 53 78.4L43 77.6C45 84 41 93 31 94C20 95 15 86 19 79C21 75.6 24 74.6 27 73Z', KOYU_SARI, -2.5, -3) + cizgi('M28 83.5Q33 81 40 82M29 88.5Q33 86.8 38 87.4', 2, '#A86F14')) +
    [[70, 13.5, 3.2], [79, 9.5, 3.8], [89, 7, 4.4]].map(([x, y, r], i) => sol([0, 0, 1, 1, 1, 0], 2.7, duz(elips(x, y, r), KOYU_SARI), -i * 0.35, 1)).join(''),

  uykulu: () =>
    buyu(['1 1', '1.035 .965', '1 1'], 48, 87, 3,
      top() + yanak() + cizgi('M24.5 48Q32 55 39.5 48M56.5 48Q64 55 71.5 48', 4) +
      buyu(['.8 .7', '1.15 1.25', '.8 .7'], 47, 70, 3, duz(elips(47, 70, 6, 6.6), AGIZ)) +
      // Uyku başlığı ve sallanan ponponu.
      hacim('M13 41C13 18 30 5 50 6C70 7 84 18 90 36C84 34 80 34 77 36L82 41Q48 24 13 41Z', '#3E6FA8', -3, -3) + cizgi('M34 13Q29 19 28.5 26M54 9.5Q52 16 53.5 24', 3.4, '#8FB6D9') +
      hacim('M13 36Q48 17 83 36Q87 39 84.5 43Q82 46 78 44Q48 29 18 44Q14 46 11.5 43Q9 39 13 36Z', '#F4F1E6', -2, -2.5) +
      don([-10, 10, -10], 87, 32, 1.5, hacim(elips(88, 41, 6.4), '#F4F1E6', -2, -2))) +
    [[11, 27, 8, 0], [5, 14, 6, 1.5]].map(([x, y, r, gecikme]) => sol([0, 1, 0], 3, kay(['5 12', '0 2', '3 -8'], 3, cizgi(`M${x} ${y - r}H${x + r}L${x} ${y}H${x + r}`, 3.2, '#5C93CF'), gecikme), gecikme, 0.95)).join(''),

  alkis: () => buyut(0.9,
    sol([0, 0, 1, 0], 0.5, cizgi('M48 3V12M31 6L35 14M65 6L61 14M17 15L23 21M79 15L73 21', 3.4, KOYU_SARI), 0, 1) +
    kay(['5 0', '-3 0', '5 0'], 0.5, `<g transform="translate(13 5) rotate(16 48 80) scale(-1 1) translate(-96 0)">${el('#B65D44')}</g>`) +
    kay(['-5 0', '3 0', '-5 0'], 0.5, `<g transform="translate(-11 5) rotate(-14 48 80)">${el('#1F6E70')}</g>`), 48, 70),

  ates: () =>
    sol([0.25, 0.6, 0.25], 0.9, duz(elips(48, 88, 26, 5), '#F28A2E'), 0, 0.4) +
    [[20, -4, 0], [76, 5, 0.5], [62, -3, 1]].map(([x, yon, gecikme]) => sol([0, 1, 0], 1.5, kay(['0 0', `${yon} -26`, '0 -54'], 1.5, duz(elips(x, 66, 2.6), '#FFB03A'), gecikme), gecikme, 0.9)).join('') +
    buyu(['1 1', '.95 1.05', '1.04 .96', '.98 1.03', '1 1'], 48, 90, 0.8,
      hacim('M48 91C28 91 15 78 16 61C17 47 26 41 28 27C35 31 38 37 39 43C43 32 44 18 39 4C56 11 65 27 65 42C69 39 71 34 71 29C79 38 82 50 81 61C80 79 68 91 48 91Z', '#E9502B', -4, -4)) +
    buyu(['1 1', '1.06 .92', '.95 1.08', '1 1'], 48, 90, 0.6,
      duz('M48 91C34 91 25 82 26 69C27 59 33 54 35 45C41 49 43 54 44 58C48 51 50 42 48 33C60 41 65 53 64 62C67 60 69 57 69 54C72 60 73 65 72 70C71 83 62 91 48 91Z', '#FF9A2E')) +
    buyu(['1 1', '.92 1.12', '1.06 .9', '1 1'], 48, 90, 0.5,
      duz('M48 91C39 91 33 85 34 76C35 69 39 66 41 60C45 63 46 67 47 70C50 66 51 61 50 56C58 62 62 70 61 77C60 86 55 91 48 91Z', '#FFE07A')),
}

export const ifadeKimlikleri = Object.keys(cizimler)

export function ifadeSvg(kimlik, hareket = true) {
  hareketiAc(hareket)
  return portre([null, cizimler[kimlik]])
}

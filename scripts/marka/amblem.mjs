// Ana vektör. Yukarıdan bakılan küçük bir tavla: ceviz çerçeve, pirinç kakma, karşılıklı haneler, çapraz duran iki pul ve ortada zar.
// Hiçbir harf taşımaz. Çizim 180° döndüğünde aynı dengeyi korur.
import { brand } from '../../src/brand.ts'

const { ceviz, petrol, sedef, pirinc, kiremit } = brand.colors
/** Petrol üstünde seçilsin diye kiremidin açılmış tonu. */
const KIREMIT_ACIK = '#D27B55'
/** Koyu zeminde çerçeve kaybolmasın diye cevizin açılmış tonu. */
const CEVIZ_ACIK = '#6E4431'
const OBSIDYEN = '#0B2123'

const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${body}</svg>\n`
const olcek = (s, ic) => `<g transform="translate(${+(48 - 48 * s).toFixed(2)} ${+(48 - 48 * s).toFixed(2)}) scale(${s})">${ic}</g>`
const daire = (x, y, r, renk) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${renk}"/>`
const halka = (x, y, r, renk, kalinlik) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${renk}" stroke-width="${kalinlik}"/>`
const hane = (x, en, taban, uc, renk) => `<path d="M${x} ${taban}H${+(x + en).toFixed(1)}L${+(x + en / 2).toFixed(1)} ${uc}Z" fill="${renk}"/>`

const EN = 25.4
const SOL = 9.9
const sutun = i => +(SOL + i * EN).toFixed(1)
const haneler = (tek, cift) => [0, 1, 2].map(i =>
  hane(sutun(i), EN, 8.5, 46.6, i % 2 ? tek : cift) + hane(sutun(i), EN, 87.5, 49.4, i % 2 ? cift : tek)).join('')
const BENEK = [[-7.5, -7.5], [7.5, -7.5], [0, 0], [-7.5, 7.5], [7.5, 7.5]]
const zar = `<g transform="translate(48 48) rotate(14)"><rect x="-16.6" y="-16.6" width="33.2" height="33.2" rx="8.6" fill="${petrol}"/>` +
  `<rect x="-14.6" y="-14.6" width="29.2" height="29.2" rx="6.8" fill="${sedef}"/>${BENEK.map(([x, y]) => daire(x, y, 3.2, kiremit)).join('')}</g>`
const pullar = daire(22.6, 25, 12.8, petrol) + daire(22.6, 25, 9.3, OBSIDYEN) + halka(22.6, 25, 9.3, pirinc, 2.2) + halka(22.6, 25, 5.2, pirinc, 2) +
  daire(73.4, 71, 12.8, petrol) + daire(73.4, 71, 10.4, sedef) + halka(73.4, 71, 6.2, pirinc, 2.2)
const ic = `<clipPath id="m"><rect x="8.5" y="8.5" width="79" height="79" rx="12"/></clipPath><rect x="8.5" y="8.5" width="79" height="79" rx="12" fill="${petrol}"/>` +
  `<g clip-path="url(#m)">${haneler(KIREMIT_ACIK, sedef)}${pullar}</g>` +
  `<rect x="8.5" y="8.5" width="79" height="79" rx="12" fill="none" stroke="${pirinc}" stroke-width="1.8"/>${zar}`
const zemin = (r, renk) => `<rect width="96" height="96" rx="${r}" fill="${renk}"/>`

/**
 * 16–48 px için sade çizim. Pullar bu boyda erir, geriye ceviz çerçeve, dört hane ve dörtlü zar kalır.
 * Ölçüler 16'lık ızgaraya oturur, 16 pikselde her benek tam iki pikseldir.
 */
const kare = (x, y, boy, r, renk) => `<rect x="${x * 6}" y="${y * 6}" width="${boy * 6}" height="${boy * 6}" rx="${r}" fill="${renk}"/>`
const kucuk = zemin(18, CEVIZ_ACIK) + `<clipPath id="k"><rect x="6" y="6" width="84" height="84" rx="12"/></clipPath><g clip-path="url(#k)">${kare(1, 1, 14, 0, petrol)}` +
  [6, 48].map((x, i) => hane(x, 42, 6, 48, i ? sedef : KIREMIT_ACIK) + hane(x, 42, 90, 48, i ? KIREMIT_ACIK : sedef)).join('') +
  `<rect x="20" y="20" width="56" height="56" rx="14" fill="${petrol}"/>` +
  kare(4, 4, 8, 10, sedef) + [[5, 5], [9, 5], [5, 9], [9, 9]].map(([x, y]) => kare(x, y, 2, 6, kiremit)).join('') + '</g>'

/** Tek renkte dolgular yerine boşluklar konuşur. Zar ve pullar hanelerin içinden kesilir. */
const tekRenk = `<mask id="t"><rect width="96" height="96" fill="#fff"/><g transform="translate(48 48) rotate(14)"><rect x="-17.4" y="-17.4" width="34.8" height="34.8" rx="9" fill="#000"/>` +
  `<rect x="-14.4" y="-14.4" width="28.8" height="28.8" rx="6.8" fill="#fff"/>${BENEK.map(([x, y]) => daire(x, y, 3.2, '#000')).join('')}</g>` +
  [[22.6, 25], [73.4, 71]].map(([x, y]) => daire(x, y, 13, '#000') + daire(x, y, 10.4, '#fff') + halka(x, y, 6, '#000', 2.2)).join('') + '</mask>' +
  `<clipPath id="m"><rect x="8.5" y="8.5" width="79" height="79" rx="12"/></clipPath><g fill="currentColor" mask="url(#t)"><g clip-path="url(#m)">${haneler('currentColor', 'currentColor')}` +
  `<rect x="-15" y="-15" width="30" height="30" rx="6" transform="translate(48 48) rotate(14)"/>${daire(22.6, 25, 11, 'currentColor')}${daire(73.4, 71, 11, 'currentColor')}</g></g>` +
  `<rect x="3" y="3" width="90" height="90" rx="18" fill="none" stroke="currentColor" stroke-width="5"/>`

/** Android durum çubuğunda yalnız saydamlık görünür. 24 pikselde seçilen tek biçim zardır. */
const rozet = `<mask id="r"><rect width="96" height="96" fill="#fff"/>${BENEK.map(([x, y]) => daire(48 + 2.35 * x, 48 + 2.35 * y, 8.4, '#000')).join('')}</mask>` +
  '<rect x="9" y="9" width="78" height="78" rx="19" fill="#fff" mask="url(#r)" transform="rotate(14 48 48)"/>'

export const amblemler = {
  /** Koyu zemin üstünde kullanılan amblem. */
  koyu: svg(zemin(21, CEVIZ_ACIK) + ic),
  /** Açık zemin üstünde kullanılan amblem. */
  acik: svg(zemin(21, ceviz) + ic),
  tekRenk: svg(tekRenk),
  /** 16–48 px sekme simgesi. */
  kucuk: svg(kucuk),
  /** Yuvarlatılmış köşeli uygulama simgesi. */
  uygulama: svg(zemin(21, CEVIZ_ACIK) + ic),
  /** iOS köşeyi kendisi keser, zemin tam dolu ve opaktır. */
  apple: svg(zemin(0, CEVIZ_ACIK) + olcek(0.97, ic)),
  /** Android maskesi için içerik ortadaki %80'lik güvenli dairededir. */
  maskable: svg(zemin(0, CEVIZ_ACIK) + olcek(0.75, ic)),
  /** Telefon bildiriminin küçük simgesi. */
  rozet: svg(rozet),
}

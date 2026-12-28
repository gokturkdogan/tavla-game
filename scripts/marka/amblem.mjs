// Ana vektör. Pirinç halka tavla puludur. İçeride halkaya oturan karşılıklı iki hane üçgeni,
// aralarındaki boşlukta S durur. Üçgenler birbirinin 180° dönüşüdür, amblem bu yüzden dengelidir.
import { brand } from '../../src/brand.ts'

const { ceviz, petrol, sedef, pirinc, kiremit } = brand.colors
/** Petrol üstünde seçilsin diye kiremidin açılmış tonu. */
const KIREMIT_ACIK = '#D27B55'
const S = 'M66 20.5C61 17.5 55 16 48 16C34 16 25 22.5 25 32C25 43 37 45.5 48 48C59 50.5 71 53 71 64C71 73.5 62 80 48 80C41 80 35 78.5 30 75.5'
const UCGEN = 'M41.5 32L108 26V52Z'

const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${body}</svg>\n`
const olcek = (s, ic) => `<g transform="translate(${+(48 - 48 * s).toFixed(2)} ${+(48 - 48 * s).toFixed(2)}) scale(${s})">${ic}</g>`
const zemin = (r, ic) => `<rect width="96" height="96" rx="${r}" fill="${petrol}"/>${ic}`
const harf = (renk, kalinlik) => `<path d="${S}" fill="none" stroke="${renk}" stroke-width="${kalinlik}"/>`

const pul = ({ harfRengi, ucgen, halka }) =>
  `<clipPath id="p"><circle cx="48" cy="48" r="43"/></clipPath><g clip-path="url(#p)">` +
  olcek(0.86, `<path d="${UCGEN}" fill="${ucgen}"/><path d="${UCGEN}" fill="${ucgen}" transform="rotate(180 48 48)"/>` + harf(harfRengi, 14)) +
  `</g><circle cx="48" cy="48" r="43.5" fill="none" stroke="${halka}" stroke-width="4"/>`

const koyu = pul({ harfRengi: sedef, ucgen: KIREMIT_ACIK, halka: pirinc })
const acik = pul({ harfRengi: petrol, ucgen: kiremit, halka: ceviz })
/** Küçük boyda halka ve üçgen eriyeceği için aynı S tek başına ve daha kalın kullanılır. */
const yalin = renk => olcek(1.06, harf(renk, 17))

export const amblemler = {
  /** Koyu zemin üstünde kullanılan amblem. */
  koyu: svg(koyu),
  /** Açık zemin üstünde kullanılan amblem. */
  acik: svg(acik),
  tekRenk: svg(yalin('currentColor')),
  /** 16–48 px sekme simgesi. */
  kucuk: svg(zemin(20, yalin(sedef))),
  /** Yuvarlatılmış köşeli uygulama simgesi. */
  uygulama: svg(zemin(21, olcek(0.86, koyu))),
  /** iOS köşeyi kendisi keser, zemin tam dolu ve opaktır. */
  apple: svg(zemin(0, olcek(0.84, koyu))),
  /** Android maskesi için içerik ortadaki %80'lik güvenli dairededir. */
  maskable: svg(zemin(0, olcek(0.76, koyu))),
}

// Vektör çizimlerin ortak hareketi. Hareket SVG'nin içindedir (SMIL), betik ve biçim kuralı gerektirmez.
import { cizgi, duz, elips } from './avatarlar.mjs'

let hareketli = true
/** Kapalıyken aynı çizim durağan üretilir. */
export const hareketiAc = acik => { hareketli = acik }

const YUMUSAK = '.45 0 .55 1'
const sureler = (degerler, sure, gecikme) => {
  const adim = degerler.length - 1
  return ` values="${degerler.join(';')}" dur="${sure}s" begin="${-gecikme}s" repeatCount="indefinite" calcMode="spline" keySplines="${Array(adim).fill(YUMUSAK).join(';')}"`
}
/** Grubu sürekli oynatır. İlk ve son değer aynıdır, döngünün ek yeri görünmez. Negatif başlangıç grupları birbirinden ayırır. */
const oynat = (tur, degerler, sure, ic, gecikme = 0) =>
  (hareketli ? `<g>${`<animateTransform attributeName="transform" type="${tur}"${sureler(degerler, sure, gecikme)}/>`}${ic}</g>` : ic)
export const kay = (degerler, sure, ic, gecikme) => oynat('translate', degerler, sure, ic, gecikme)
export const don = (acilar, x, y, sure, ic, gecikme) => oynat('rotate', acilar.map(aci => `${aci} ${x} ${y}`), sure, ic, gecikme)
/** Merkezinden büyür. `oranlar` "en boy" biçimindedir. */
export const buyu = (oranlar, x, y, sure, ic, gecikme) =>
  (hareketli ? `<g transform="translate(${x} ${y})">${oynat('scale', oranlar, sure, `<g transform="translate(${-x} ${-y})">${ic}</g>`, gecikme)}</g>` : ic)
export const sol = (degerler, sure, ic, gecikme = 0, durgun = degerler[0]) =>
  `<g opacity="${durgun}">${hareketli ? `<animate attributeName="opacity"${sureler(degerler, sure, gecikme)}/>` : ''}${ic}</g>`
/** Göz kapağı: çoğu zaman görünmez, kısa süre iner. */
export const kirp = (ic, gecikme = 0) => (hareketli ? sol([0, 0, 0, 0, 0, 0, 0, 0, 1, 0], 4.6, ic, gecikme) : '')
export const kapak = (dx, y, r, renk) => kirp(duz(elips(48 - dx, y, r) + elips(48 + dx, y, r), renk) + cizgi(`M${48 - dx - r * 0.7} ${y}H${48 - dx + r * 0.7}M${48 + dx - r * 0.7} ${y}H${48 + dx + r * 0.7}`, 2))
export const yildiz = (x, y, r, renk = '#FFF3D0') => duz(`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`, renk)
export const yildizlar = (yerler, renk) => yerler.map(([x, y, r], i) => sol([0.25, 1, 0.25], 2.2 + (i % 3) * 0.7, yildiz(x, y, r, renk), i * 0.6, 0.85)).join('')

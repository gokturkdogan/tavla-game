// README kliplerinin ortak parçaları: elle ilerletilen saat, ışıklı geçiş ve hareketli WebP yazımı.
import { writeFile } from 'node:fs/promises'
import sharp from 'sharp'

/** Klipler saniyede bu kadar karedir. */
export const KARE_HIZI = 25
const KARE_MS = 1000 / KARE_HIZI
/** Sahne her karede bu kadar kez çizilir. Kareler arası süre kısa kalınca sahne kendini yavaş sanıp çözünürlük düşürmez. */
const ARA_ADIM = 3

/**
 * Sayfanın saatini elle ilerletilir kılar. Kareler bilgisayarın hızından bağımsız, tam eşit aralıklı çıkar.
 * `saat.dur()` çağrılana kadar sayfa gerçek saatle yüklenir.
 */
export const saatKur = sayfa => sayfa.addInitScript(() => {
  const gercek = { an: performance.now.bind(performance), iste: window.requestAnimationFrame.bind(window), birak: window.cancelAnimationFrame.bind(window) }
  const sira = new Map()
  let simdi = null
  let no = 0
  performance.now = () => simdi ?? gercek.an()
  window.requestAnimationFrame = is => {
    if (simdi === null) return gercek.iste(is)
    sira.set(--no, is)
    return no
  }
  window.cancelAnimationFrame = id => { if (!sira.delete(id)) gercek.birak(id) }
  // Duman ve kıvılcımlar da her çekimde aynı dağılır.
  let tohum = 7
  Math.random = () => { tohum = (tohum * 16807) % 2147483647; return tohum / 2147483647 }
  window.saat = {
    dur() { simdi = gercek.an() },
    ilerle(ms) {
      simdi += ms
      const isler = [...sira.values()]
      sira.clear()
      for (const is of isler) is(simdi)
    },
  }
})

/** Sayfayı çekmeden bir kare ilerletir. */
export const ilerlet = sayfa => sayfa.evaluate(([adim, ms]) => { for (let i = 0; i < adim; i++) window.saat.ilerle(ms / adim) }, [ARA_ADIM, KARE_MS])

const cekiciler = new WeakMap()
/** Sayfanın hızlı ekran görüntüsü bağlantısı, bir kez açılır. */
function cekici(sayfa) {
  if (!cekiciler.has(sayfa)) cekiciler.set(sayfa, sayfa.context().newCDPSession(sayfa))
  return cekiciler.get(sayfa)
}

/** Bir kare ilerler ve ekranı ham piksel olarak verir. `kirp` pencerenin yalnız bir bölümünü alır. */
export async function kareAl(sayfa, { width, height }, { ilerle = true, kirp } = {}) {
  if (ilerle) await ilerlet(sayfa)
  const { data } = await (await cekici(sayfa)).send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, ...(kirp && { clip: { ...kirp, scale: 1 } }) })
  return sharp(Buffer.from(data, 'base64')).resize(width, height, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer()
}

const yumusat = t => t * t * (3 - 2 * t)

/** Eğik bir ışık bandı soldan sağa geçer, ardında `yeni` kare kalır. `t` 0 iken `eski`, 1 iken `yeni` tam görünür. */
export function isikliGecis(eski, yeni, t, { width, height }, renk) {
  const sonuc = Buffer.allocUnsafe(eski.length)
  const [egim, yari] = [0.42 * height, 0.09 * width]
  const on = -yari - egim + yumusat(t) * (width + 2 * yari + egim)
  const [r, g, b] = [1, 3, 5].map(i => parseInt(renk.slice(i, i + 2), 16))
  for (let y = 0, i = 0; y < height; y++) {
    const kenar = on + egim * (1 - y / height)
    for (let x = 0; x < width; x++, i += 3) {
      const uzaklik = x - kenar
      const kaynak = uzaklik < 0 ? yeni : eski
      // Band öne keskin, arkaya uzun söner.
      const isik = Math.exp(-((uzaklik / (uzaklik > 0 ? yari * 0.12 : yari * 0.5)) ** 2))
      sonuc[i] = Math.min(255, kaynak[i] + r * isik * 0.85)
      sonuc[i + 1] = Math.min(255, kaynak[i + 1] + g * isik * 0.85)
      sonuc[i + 2] = Math.min(255, kaynak[i + 2] + b * isik * 0.85)
    }
  }
  return sonuc
}

/** İki kareyi verilen oranda karıştırır. */
export const karistir = (eski, yeni, t) => Buffer.from(eski.map((deger, i) => deger + (yeni[i] - deger) * t))

/** Ham kareleri sonsuz dönen WebP olarak yazar. */
export async function klipYaz(yol, kareler, { width, height }, { quality = 82, hiz = KARE_HIZI } = {}) {
  const webp = await sharp(Buffer.concat(kareler), { raw: { width, height: height * kareler.length, channels: 3, pageHeight: height }, limitInputPixels: false })
    .webp({ quality, effort: 4, loop: 0, delay: kareler.map(() => Math.round(1000 / hiz)) })
    .toBuffer()
  await writeFile(new URL('../../' + yol, import.meta.url), webp)
  console.log(`OK · ${yol} · ${kareler.length} kare · ${(kareler.length / hiz).toFixed(1)} sn · ${Math.round(webp.length / 1024)} KB`)
}

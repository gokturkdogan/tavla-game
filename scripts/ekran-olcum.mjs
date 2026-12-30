// `pnpm shots --olc` ve `--denetle` için metin sonuçlar. Görüntü açmadan yerleşim hatasını gösterir.

/** Görünen her eşleşmenin yeri ve boyutu, seçici başına en çok 8 satır. */
export async function olc(sayfa, seciciler) {
  const sonuc = []
  for (const secici of seciciler) {
    const satirlar = await sayfa.locator(secici).evaluateAll(ogeler => ogeler.map(o => {
      const k = o.getBoundingClientRect()
      const ad = (o.getAttribute('aria-label') ?? o.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 30)
      return k.width && k.height ? `x${Math.round(k.x)} y${Math.round(k.y)} ${Math.round(k.width)}×${Math.round(k.height)} ${getComputedStyle(o).fontSize} "${ad}"` : ''
    }).filter(Boolean))
    sonuc.push(...(satirlar.length ? satirlar.slice(0, 8).map(s => `${secici} ${s}`) : [`${secici} görünmüyor`]))
  }
  return sonuc
}

/** Kesik metin, 44 CSS px altındaki dokunma hedefi ve yatayda ekran dışına taşan düğme. En çok 12 bulgu. */
export function denetle(sayfa) {
  return sayfa.evaluate(() => {
    const EN_AZ = 44
    const bulgu = new Set()
    const ad = o => `${o.tagName.toLowerCase()} "${(o.getAttribute('aria-label') ?? o.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)}"`
    const gorunur = o => o.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    for (const o of document.querySelectorAll('button, a[href], [role=button], [role=tab], input, select')) {
      if (!gorunur(o)) continue
      // Küçük girdilerin dokunma alanı çoğunlukla etiketidir.
      const k = (o.closest('label') ?? o).getBoundingClientRect()
      // Yalnız ekran okuyucu için gizlenen öğe 1 px olur.
      if (k.width <= 1 || k.height <= 1) continue
      if (Math.min(k.width, k.height) < EN_AZ - 0.5) bulgu.add(`küçük hedef ${Math.round(k.width)}×${Math.round(k.height)} ${ad(o)}`)
      const kayan = [...function* () { for (let u = o.parentElement; u; u = u.parentElement) yield u }()].some(u => /auto|scroll/.test(getComputedStyle(u).overflowX))
      if (!kayan && (k.left < -1 || k.right > innerWidth + 1)) bulgu.add(`ekran dışı ${ad(o)}`)
    }
    for (const o of document.querySelectorAll('body *')) {
      if (![...o.childNodes].some(n => n.nodeType === 3 && n.data.trim()) || !gorunur(o)) continue
      const stil = getComputedStyle(o)
      if (o.clientWidth > 1 && stil.overflowX !== 'visible' && !/auto|scroll/.test(stil.overflowX) && o.scrollWidth > o.clientWidth + 1) {
        bulgu.add(`kesik metin ${o.clientWidth}/${o.scrollWidth} px ${ad(o)}`)
      }
    }
    return [...bulgu].slice(0, 12)
  })
}

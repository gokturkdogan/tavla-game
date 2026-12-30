// `pnpm shots --adim` metnini okur ve sayfada uygular.
const ROLLER = ['button', 'link', 'tab', 'menuitem', 'menuitemradio', 'radio', 'checkbox', 'switch', 'option']
const TURLER = {
  tikla: v => v.length > 0,
  yaz: v => /^[^=]+=/.test(v),
  bas: v => v.length > 0,
  kaydir: v => /^-?\d+$/.test(v),
  bekle: v => /^\d+$/.test(v),
  masa: v => /^(\d{1,2}|[a-zA-Z]+)$/.test(v),
  surukle: v => /^\d+,\d+>\d+,\d+$/.test(v),
}

/** "tikla:Ayarlar; bekle:300" → [{ tur, deger }] */
export function adimlariOku(metin) {
  return metin.split(';').map(x => x.trim()).filter(Boolean).map(parca => {
    const ayrac = parca.indexOf(':')
    const tur = parca.slice(0, ayrac)
    const deger = parca.slice(ayrac + 1).trim()
    if (!Object.hasOwn(TURLER, tur) || !TURLER[tur](deger)) throw new Error('Adım anlaşılmadı: ' + parca)
    return { tur, deger }
  })
}

const kacis = metin => metin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** "Ayarlar|Настройки" iki dilden birine uyar. Tam ad önce denenir. */
const desenler = ad => {
  const secenek = ad.split('|').map(x => kacis(x.trim())).join('|')
  return [new RegExp(`^(?:${secenek})$`, 'i'), new RegExp(secenek, 'i')]
}

async function bul(sayfa, ad) {
  if (ad.startsWith('css=')) return sayfa.locator(ad).first()
  for (const name of desenler(ad)) {
    const uyan = ROLLER.map(rol => sayfa.getByRole(rol, { name })).reduce((a, b) => a.or(b))
    if (await uyan.count()) return uyan.first()
  }
  return sayfa.getByText(desenler(ad)[1]).first()
}

/** `saat` açıksa bekleme gerçek zamanda değil, sayfanın durdurulmuş saatinde geçer. */
export async function adimYap(sayfa, { tur, deger }, saat = false) {
  if (tur === 'tikla') await (await bul(sayfa, deger)).click({ timeout: 5000 })
  if (tur === 'yaz') await sayfa.getByLabel(desenler(deger.slice(0, deger.indexOf('=')))[1]).first().fill(deger.slice(deger.indexOf('=') + 1), { timeout: 5000 })
  if (tur === 'bas') await sayfa.keyboard.press(deger)
  if (tur === 'kaydir') {
    const { width, height } = sayfa.viewportSize()
    await sayfa.mouse.move(width / 2, height / 2)
    await sayfa.mouse.wheel(0, Number(deger))
  }
  if (tur === 'bekle') await (saat ? sayfa.clock.runFor(Number(deger)) : sayfa.waitForTimeout(Number(deger)))
  if (tur === 'masa') {
    const { x, y } = await sayfa.evaluate(yer => window.masa.locate(yer), /^\d+$/.test(deger) ? Number(deger) : deger)
    await sayfa.mouse.click(x, y)
  }
  if (tur === 'surukle') {
    const [[x1, y1], [x2, y2]] = deger.split('>').map(nokta => nokta.split(',').map(Number))
    await sayfa.mouse.move(x1, y1)
    await sayfa.mouse.down()
    await sayfa.mouse.move(x2, y2, { steps: 12 })
    await sayfa.mouse.up()
  }
}

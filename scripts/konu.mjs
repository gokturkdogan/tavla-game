// Bir konunun yollarını ve kararlarını getirir. Belgelerin tamamını okumaya gerek kalmaz.
// node scripts/konu.mjs             Konu listesi
// node scripts/konu.mjs <konu>    docs/YOLLAR.md ve docs/DECISIONS.md içinde başlığı bu kelimelerin hepsini içeren bölümler
// YOLLAR bölümündeki "- Karar: Başlık" satırı, adı farklı olan karar bölümünü de getirir.
import { readFileSync } from 'node:fs'

/** Bundan uzun karar bölümünde maddelerin başı yazılır, tamamı için satır aralığı verilir. */
const SINIR = 2600
const BAS = 170

function bolumler(dosya) {
  const satirlar = readFileSync(new URL('../docs/' + dosya, import.meta.url), 'utf8').trimEnd().split('\n')
  const baslar = satirlar.flatMap((satir, i) => (satir.startsWith('## ') ? [i] : []))
  return baslar.map((bas, i) => {
    const son = baslar[i + 1] ?? satirlar.length
    return { dosya, baslik: satirlar[bas].slice(3).trim(), aralik: `${bas + 1}-${son}`, govde: satirlar.slice(bas + 1, son).filter(Boolean) }
  })
}
/** "Dükkân", "dukkan" ve "DÜKKAN" aynı sayılır. */
const yalin = metin => metin.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i')

const yollar = bolumler('YOLLAR.md')
const kararlar = bolumler('DECISIONS.md')
const aranan = process.argv.slice(2).map(yalin)
if (!aranan.length) {
  console.log('Yollar · ' + yollar.map(b => b.baslik).join(' | '))
  console.log('Kararlar · ' + kararlar.map(b => b.baslik).join(' | '))
} else {
  const uyar = b => aranan.every(a => yalin(b.baslik).includes(a))
  const yol = yollar.filter(uyar)
  const bagli = yol.flatMap(b => b.govde).flatMap(s => /^- Karar: (.+)$/.exec(s)?.[1].split(' | ') ?? [])
  const karar = kararlar.filter(b => uyar(b) || bagli.includes(b.baslik))
  for (const b of [...yol, ...karar]) {
    const uzun = b.govde.join('\n').length > SINIR
    console.log(`## ${b.baslik} · docs/${b.dosya}:${b.aralik}${uzun ? ' · maddelerin başı, tamamı için bu aralığı oku' : ''}`)
    for (const s of b.govde) if (!s.startsWith('- Karar: ')) console.log(uzun && s.length > BAS ? s.slice(0, BAS) + '…' : s)
  }
  if (!yol.length && !karar.length) {
    console.error('Konu bulunamadı. Liste için: node scripts/konu.mjs')
    process.exitCode = 1
  }
}

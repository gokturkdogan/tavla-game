// Dosyanın tamamını okumadan yerini bulmak için kod haritası.
// node scripts/harita.mjs <dosya|klasör>...            Ana hat: satır aralığı, tür, ad. Klasörde dosya başına dışa açılan adlar.
// node scripts/harita.mjs -s <sembol> [dosya|klasör]   Yalnız o sembolün kodu, satır numarasıyla. Uzunsa ana hattı, --tam ile hepsi.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import ts from 'typescript'

const KOK = fileURLToPath(new URL('../', import.meta.url))
const KOD = /\.(ts|tsx|mjs|js)$/
/** Bundan uzun kapsayıcıların içi de listelenir. */
const UZUN = 60
/** Bundan uzun sembolün kodu yerine ana hattı gelir. */
const SINIR = 160

const bitir = mesaj => {
  console.error(mesaj)
  process.exit(2)
}

let secim
try {
  secim = parseArgs({ allowPositionals: true, options: { sembol: { type: 'string', short: 's' }, tam: { type: 'boolean', default: false } } })
} catch {
  bitir('Kullanım · node scripts/harita.mjs <dosya|klasör>...   veya   -s <sembol> [dosya|klasör] [--tam]')
}
const { values, positionals } = secim
if (!values.sembol && !positionals.length) bitir('Kullanım · node scripts/harita.mjs <dosya|klasör>...   veya   -s <sembol> [dosya|klasör] [--tam]')

const goreli = yol => relative(KOK, yol)
const bilgi = yol => statSync(yol, { throwIfNoEntry: false }) ?? bitir('Bulunamadı · ' + goreli(yol))
const dosyalar = yol => {
  if (!bilgi(yol).isDirectory()) return [yol]
  return readdirSync(yol, { withFileTypes: true })
    .filter(x => !x.name.startsWith('.') && x.name !== 'node_modules')
    .flatMap(x => (x.isDirectory() ? dosyalar(join(yol, x.name)) : /\.(ts|tsx|mjs|js|css)$/.test(x.name) ? [join(yol, x.name)] : []))
    .sort()
}

const satirlar = metin => metin.replace(/\n$/, '').split('\n').length

function ayristir(yol) {
  const metin = readFileSync(yol, 'utf8')
  return ts.createSourceFile(yol, metin, ts.ScriptTarget.Latest, true, yol.endsWith('x') ? ts.ScriptKind.TSX : undefined)
}

const islev = dugum => dugum && (ts.isArrowFunction(dugum) || ts.isFunctionExpression(dugum))
const disa = dugum => (ts.canHaveModifiers(dugum) && ts.getModifiers(dugum)?.some(x => x.kind === ts.SyntaxKind.ExportKeyword)) ?? false
const adi = dugum => dugum.name?.getText() ?? 'default'
const kisa = (metin, en = 90) => {
  const tek = metin.replace(/\s+/g, ' ')
  return tek.length > en ? tek.slice(0, en - 1) + '…' : tek
}
const imza = dugum => (dugum.parameters ? kisa('(' + dugum.parameters.map(p => p.name.getText()).join(', ') + ')', 70) : '')

/** Bir bloktaki adlandırılmış tanımlar. Alt düzeyde yalnız işlev ve yöntemler sayılır. */
function tanimlar(ifadeler, ust = true) {
  return ifadeler.flatMap(d => {
    const temel = { dugum: d, disa: disa(d) }
    if (ts.isFunctionDeclaration(d)) return [{ ...temel, tur: 'function', ad: adi(d), imza: imza(d), ic: d.body?.statements }]
    if (ts.isClassDeclaration(d)) return [{ ...temel, tur: 'class', ad: adi(d), imza: '', ic: d.members }]
    if (ts.isMethodDeclaration(d) || ts.isGetAccessor(d) || ts.isConstructorDeclaration(d)) {
      return [{ ...temel, tur: 'method', ad: d.name?.getText() ?? 'constructor', imza: imza(d), ic: d.body?.statements }]
    }
    if (ts.isVariableStatement(d)) {
      return d.declarationList.declarations.flatMap(v => {
        const deger = v.initializer
        const kod = islev(deger)
        if (!ust && !kod) return []
        const ic = kod && ts.isBlock(deger.body) ? deger.body.statements : undefined
        return [{ ...temel, tur: 'const', ad: v.name.getText().replace(/\s+/g, ' '), imza: kod ? imza(deger) : '', ic }]
      })
    }
    if (ust && ts.isInterfaceDeclaration(d)) return [{ ...temel, tur: 'interface', ad: adi(d), imza: '' }]
    if (ust && ts.isTypeAliasDeclaration(d)) return [{ ...temel, tur: 'type', ad: adi(d), imza: '' }]
    if (ust && ts.isExpressionStatement(d) && ts.isCallExpression(d.expression)) {
      const [ilk] = d.expression.arguments
      const son = d.expression.arguments.at(-1)
      const baslik = ilk && ts.isStringLiteralLike(ilk) ? ilk.text : ''
      if (baslik) return [{ ...temel, tur: d.expression.expression.getText().slice(0, 20), ad: kisa(baslik), imza: '', ic: islev(son) && ts.isBlock(son.body) ? son.body.statements : undefined }]
    }
    return []
  })
}

function aralik(kaynak, dugum) {
  const no = konum => kaynak.getLineAndCharacterOfPosition(konum).line + 1
  return [no(dugum.getStart()), no(dugum.getEnd())]
}

function yazAnaHat(kaynak, ifadeler, girinti = '  ', ust = true) {
  for (const t of tanimlar([...ifadeler], ust)) {
    const [bas, son] = aralik(kaynak, t.dugum)
    console.log(`${girinti}${bas === son ? bas : bas + '-' + son} ${t.disa ? 'export ' : ''}${t.tur} ${kisa(t.ad)}${t.imza}`)
    if (t.ic && son - bas >= UZUN) yazAnaHat(kaynak, t.ic, girinti + '  ', /^(describe|test\.describe)/.test(t.tur))
  }
}

function cssAnaHat(metin) {
  let derinlik = 0
  let bas = 0
  let secici = ''
  metin.replace(/\/\*[\s\S]*?\*\//g, x => x.replace(/[^\n]/g, ' ')).split('\n').forEach((satir, i) => {
    if (derinlik === 0 && satir.trim() && !secici) bas = i + 1
    if (derinlik === 0) secici += satir.split('{')[0].trim() + ' '
    derinlik += (satir.match(/{/g)?.length ?? 0) - (satir.match(/}/g)?.length ?? 0)
    if (derinlik === 0 && /[};]/.test(satir)) {
      console.log(`  ${bas === i + 1 ? bas : bas + '-' + (i + 1)} ${kisa(secici.trim())}`)
      secici = ''
    }
  })
}

function sembolBul(ad, yollar) {
  const bulunan = []
  const gez = (kaynak, yol, ifadeler, ust) => {
    for (const t of tanimlar([...ifadeler], ust)) {
      if (t.ad === ad) bulunan.push({ kaynak, yol, t })
      if (t.ic) gez(kaynak, yol, t.ic, false)
    }
  }
  for (const yol of yollar.flatMap(dosyalar)) {
    if (!KOD.test(yol) || !readFileSync(yol, 'utf8').includes(ad)) continue
    const kaynak = ayristir(yol)
    gez(kaynak, yol, kaynak.statements, true)
  }
  return bulunan
}

if (values.sembol) {
  const yollar = (positionals.length ? positionals : ['src', 'scripts', 'tests']).map(x => resolve(positionals.length ? '.' : KOK, x))
  const bulunan = sembolBul(values.sembol, yollar)
  if (!bulunan.length) {
    console.error('Tanım bulunamadı · ' + values.sembol)
    process.exitCode = 1
  }
  for (const { kaynak, yol, t } of bulunan) {
    const [bas, son] = aralik(kaynak, t.dugum)
    console.log(`${goreli(yol)}:${bas}-${son}`)
    if (!values.tam && son - bas >= SINIR && t.ic) {
      console.log(`  ${son - bas + 1} satır, ana hattı aşağıda. Kodun tamamı için --tam`)
      yazAnaHat(kaynak, t.ic, '  ', false)
      continue
    }
    // Tanımın üstündeki açıklama da gelir.
    const ilk = kaynak.getLineAndCharacterOfPosition(ts.getLeadingCommentRanges(kaynak.text, t.dugum.getFullStart())?.at(-1)?.pos ?? t.dugum.getStart()).line
    kaynak.text.split('\n').slice(Math.min(ilk, bas - 1), son).forEach((satir, i) => console.log(`${Math.min(ilk, bas - 1) + i + 1}\t${satir}`))
  }
} else {
  for (const hedef of positionals.map(x => resolve(x))) {
    const klasor = bilgi(hedef).isDirectory()
    for (const yol of dosyalar(hedef)) {
      const metin = readFileSync(yol, 'utf8')
      const baslik = `${goreli(yol)} · ${satirlar(metin)} satır`
      if (klasor) {
        const adlar = KOD.test(yol) ? tanimlar([...ayristir(yol).statements]).filter(t => t.disa).map(t => t.ad) : []
        console.log(baslik + (adlar.length ? ' · ' + kisa(adlar.join(', '), 160) : ''))
        continue
      }
      console.log(baslik)
      if (yol.endsWith('.css')) cssAnaHat(metin)
      else {
        const kaynak = ayristir(yol)
        yazAnaHat(kaynak, kaynak.statements)
      }
    }
  }
}

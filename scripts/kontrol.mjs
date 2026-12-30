// Birbirinden bağımsız kontrolleri aynı anda koşar. Geçen kontrol tek satır, kalan kontrol kendi özetiyle yazılır.
// node scripts/kontrol.mjs             Tamamı: repo, repo testi, lint, tip, birim
// node scripts/kontrol.mjs --degisen   İş sırasında: tip, değişen dosyalarda lint, değişikliğin ulaştığı birim testleri
import { execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const KOK = fileURLToPath(new URL('../', import.meta.url))
const args = process.argv.slice(2)
if (args.some(a => a !== '--degisen')) {
  console.error('Kullanım · node scripts/kontrol.mjs [--degisen]')
  process.exit(2)
}
const ozet = (ad, ...komut) => ['node', 'scripts/ozet.mjs', ad, ...komut]
const betik = ad => ['pnpm', '-s', ad]

function degisenler() {
  const cikti = execFileSync('git', ['status', '--porcelain', '-z', '--untracked-files=all', '--no-renames'], { cwd: KOK, encoding: 'utf8' })
  return cikti.split('\0').filter(Boolean).map(x => x.slice(3)).filter(x => /\.(ts|tsx|mjs|js)$/.test(x) && existsSync(KOK + x))
}

const kod = args.length ? degisenler() : []
const isler = args.length
  ? {
      ...(kod.length ? { lint: ozet('lint', 'eslint', '--max-warnings', '0', '--no-warn-ignored', ...kod) } : {}),
      typecheck: betik('typecheck'),
      test: ozet('test', 'vitest', 'run', '--changed', '--passWithNoTests'),
    }
  : Object.fromEntries(['repo:check', 'test:repo', 'lint', 'typecheck', 'test'].map(ad => [ad, betik(ad)]))

const kos = ([ad, [komut, ...parca]]) => new Promise(resolve => {
  const basla = Date.now()
  const cikti = []
  const surec = spawn(komut, parca, { cwd: KOK, stdio: ['ignore', 'pipe', 'pipe'] })
  surec.stdout.on('data', x => cikti.push(x))
  surec.stderr.on('data', x => cikti.push(x))
  const son = kod => {
    const sure = ((Date.now() - basla) / 1000).toFixed(1) + ' sn'
    const metin = Buffer.concat(cikti).toString().trim()
    const sayilar = metin.match(/^.*\b\d+ (?:passed|failed|skipped)\b.*$/gm)?.at(-1)?.trim() ?? ''
    console.log(kod ? `KALDI · ${ad} · ${sure} · çıkış ${kod}\n${metin.replace(/^(?:[✔ℹ].*|)\n/gm, '')}` : `GEÇTİ · ${ad} · ${sure}${sayilar ? ' · ' + sayilar : ''}`)
    resolve(kod)
  }
  surec.on('error', hata => { cikti.push(Buffer.from(hata.message)); son(1) })
  surec.on('close', kod => son(kod ?? 1))
})

const kodlar = await Promise.all(Object.entries(isler).map(kos))
process.exitCode = kodlar.some(Boolean) ? 1 : 0

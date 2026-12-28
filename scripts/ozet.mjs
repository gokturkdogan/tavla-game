// Komutu çalıştırır, tüm çıktıyı .artifacts/log/<ad>.log dosyasına yazar, ekrana kısa özet basar.
// Kullanım: node scripts/ozet.mjs <ad> <komut> [argüman...]
// Tek parça "a && b" metni kabukta, ayrı argümanlar doğrudan çalışır. Çıkış kodu aynen döner.
import { spawn } from 'node:child_process'
import { createWriteStream, mkdirSync } from 'node:fs'
import { constants } from 'node:os'
import { fileURLToPath } from 'node:url'
import { stripVTControlCharacters } from 'node:util'

const MAX_SUCCESS = 5
const MAX_FAILURE = 40
const MAX_WIDTH = 300
const RESULT = /\b\d+ (passed|failed|skipped|flaky|did not run)\b|\b(pass|fail|skipped) \d+\b|compiled successfully/i
const ERROR = /\b(error|fatal|fail(ed|ure)?|exception|panic|not found|hata)\b|\w+Error\b|ERR_|✖|✘|×/i
const CLEAN = /\b(0|no) (\w+ )?(errors?|fail(ed|ures?)?)\b|\bfail(ed|ures?)? 0\b/i

const [name, command, ...args] = process.argv.slice(2)
if (!command || !/^[a-z0-9-]+$/.test(name)) {
  console.error('Kullanım · node scripts/ozet.mjs <ad> <komut> [argüman...]')
  process.exit(2)
}

const logPath = '.artifacts/log/' + name + '.log'
const logFile = new URL('../' + logPath, import.meta.url)
mkdirSync(new URL('.', logFile), { recursive: true })
const log = createWriteStream(fileURLToPath(logFile))
const chunks = []
const keep = chunk => { chunks.push(chunk); log.write(chunk) }

const env = { ...process.env, NO_COLOR: '1' }
delete env.FORCE_COLOR
const started = Date.now()
const child = spawn(command, args, { env, shell: args.length === 0, stdio: ['ignore', 'pipe', 'pipe'] })
child.stdout.on('data', keep)
child.stderr.on('data', keep)
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal))

let done = false
child.on('error', e => finish(e.code === 'ENOENT' ? 127 : 126, 'HATA · Komut başlatılamadı: ' + command + ' (' + e.code + ')\n'))
child.on('close', (code, signal) => finish(code ?? 128 + (constants.signals[signal] ?? 0), signal ? 'HATA · Sinyalle durdu: ' + signal + '\n' : ''))

function finish(code, note) {
  if (done) return
  done = true
  if (note) keep(Buffer.from(note))
  const lines = stripVTControlCharacters(Buffer.concat(chunks).toString('utf8'))
    .split(/\r?\n/)
    .map(line => line.trimEnd())
    .map(line => line.length > MAX_WIDTH ? line.slice(0, MAX_WIDTH) + '…' : line)
  const seconds = ((Date.now() - started) / 1000).toFixed(1) + ' sn'
  if (code === 0) {
    const result = lines.filter(line => RESULT.test(line)).slice(1 - MAX_SUCCESS)
    console.log(['OK · ' + name + ' · ' + seconds + ' · ' + logPath, ...result].join('\n'))
  } else {
    console.error([...firstError(lines), 'HATA · ' + name + ' · çıkış ' + code + ' · ' + seconds + ' · ' + logPath].join('\n'))
  }
  process.exitCode = code
  log.end()
}

function firstError(lines) {
  const at = lines.findIndex(line => ERROR.test(line) && !CLEAN.test(line))
  if (at === -1) return lines.filter(Boolean).slice(-MAX_FAILURE)
  // ESLint gibi araçlarda dosya adı bloğun ilk satırındadır, hatayla birlikte gösterilir.
  let head = at
  while (head > 0 && lines[head - 1]) head--
  const block = head === at ? [] : [lines[head]]
  return [...block, ...lines.slice(at)].slice(0, MAX_FAILURE).join('\n').trimEnd().split('\n')
}

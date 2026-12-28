import { readFileSync } from 'node:fs'

const numbers = Array.from({ length: 16 }, (_, i) => String(i + 1).padStart(2, '0'))
const args = process.argv.slice(2)
const read = id => readFileSync(new URL('../docs/phases/' + id + '.md', import.meta.url), 'utf8')
if (args.length === 1 && args[0] === '--list') {
  for (const id of numbers) console.log(read(id).split(/\r?\n/, 1)[0].replace(/^# /, ''))
} else if (args.length === 1 && numbers.includes(args[0])) {
  process.stdout.write(read(args[0]))
} else {
  console.error('Kullanım: node scripts/faz.mjs 01   veya   node scripts/faz.mjs --list')
  process.exitCode = 2
}

import { readFileSync, readdirSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const read = file => readFileSync(new URL(file, root), 'utf8').replace(/\r\n/g, '\n')
const list = dir => readdirSync(new URL(dir + '/', root))
const failures = []
const check = (ok, message) => { if (!ok) failures.push(message) }

function checkFiles() {
  const base = read('CLAUDE.md')
  const state = read('docs/STATE.md')
  check(base.trim().split('\n').length <= 40 && base.length <= 2400, 'CLAUDE.md uzun. İş akışlarını ilgili skill veya kurala taşı.')
  check(!/(^|\s)@(?:\.?\/|docs\/|README)/m.test(base), 'CLAUDE.md otomatik toplu içe aktarım içeriyor.')
  check(state.trim().split('\n').length <= 14, 'STATE kaydını 14 satıra indir.')
  check(read('docs/DECISIONS.md').trim().length > 0, 'Karar özeti eksik.')
  const cfg = JSON.parse(read('.claude/settings.json'))
  check(cfg.permissions?.deny?.includes('Read(.env.local)'), 'Yerel sırlar için okuma kuralı eksik.')
  check(cfg.permissions?.defaultMode !== 'bypassPermissions', 'İzin korumaları kapatılmış.')
  check(cfg.bashOutputMaxChars === undefined || cfg.bashOutputMaxChars >= 4000, 'Çıktı sınırı geçersiz.')
  const rules = list('.claude/rules').filter(n => n.endsWith('.md'))
  for (const topic of ['engine', 'scene', 'web', 'server', 'database', 'testing']) {
    check(rules.includes(topic + '.md'), 'Eksik kural: ' + topic)
  }
  for (const name of rules) {
    const s = read('.claude/rules/' + name)
    check(/^---\npaths:\n(?:  - "[^"\n]+"\n)+---\n/.test(s), 'Koşullu paths başlığını kontrol et: ' + name)
    check(!/^  - "\*\*(?:\/\*)?"$/m.test(s), 'Fazla geniş kural: ' + name)
  }
  const skills = ['tavla-faz', 'tavla-kontrol', 'tavla-devir']
  for (const skill of skills) {
    const s = read('.claude/skills/' + skill + '/SKILL.md')
    const front = s.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? ''
    check(front.split('\n').includes('name: ' + skill), 'Skill adı uyuşmuyor: ' + skill)
    check(/^description: .+/m.test(front) && /^disable-model-invocation: true$/m.test(front), 'Manuel skill başlığını kontrol et: ' + skill)
    if (skill !== 'tavla-devir') check(s.includes('$ARGUMENTS'), 'Faz argümanı eksik: ' + skill)
  }
  const phases = list('docs/phases').filter(p => /^\d{2}\.md$/.test(p)).sort()
  check(phases.length === 16, '16 faz bekleniyor.')
  const sizes = []
  for (let i = 1; i <= 16; i++) {
    const id = String(i).padStart(2, '0')
    const p = read('docs/phases/' + id + '.md')
    check(p.startsWith('# FAZ ' + id + ' — ') && p.includes('**Kabul**'), 'Başlık veya kabul eksik: ' + id)
    check(p.length <= 5500, 'Fazı kısalt veya alt göreve böl: ' + id)
    sizes.push(p.length)
  }
  const env = read('.env.example').split('\n').filter(l => l.trim() && !l.startsWith('#'))
  check(env.every(l => /^[A-Z][A-Z_0-9]*=$/.test(l)), '.env.example içinde yalnızca boş anahtarlar kullan.')
  check(['DATABASE_URL=', 'DATABASE_URL_DIRECT=', 'TEST_DATABASE_URL='].every(k => env.includes(k)), 'DB anahtarları eksik.')
  for (const pat of ['.env', '.env.*', '!.env.example', '.claude/settings.local.json', '.vercel/']) {
    check(read('.gitignore').split('\n').includes(pat), 'Eksik gitignore kuralı: ' + pat)
  }
  if (!failures.length) {
    console.log('OK · ' + phases.length + ' faz · ' + rules.length + ' koşullu kural · ' + skills.length + ' manuel skill')
    console.log('Karakter · CLAUDE.md ' + base.length + ' · STATE ' + state.length + ' · en uzun faz ' + Math.max(...sizes))
  }
}

try { checkFiles() } catch (e) {
  failures.push(e.code ? e.code + ' · ' + (e.path ?? 'dosya') : 'Ayar sözdizimini ve dosya yapısını kontrol et.')
}
if (failures.length) {
  for (const message of failures) console.error('HATA · ' + message)
  process.exitCode = 1
}

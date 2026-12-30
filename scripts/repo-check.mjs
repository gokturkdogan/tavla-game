import { existsSync, readFileSync, readdirSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const read = file => readFileSync(new URL(file, root), 'utf8').replace(/\r\n/g, '\n')
const list = dir => readdirSync(new URL(dir + '/', root))
const failures = []
const check = (ok, message) => { if (!ok) failures.push(message) }
/** Metindeki repo yolları. `{a,b}` açılır, `<konu>` gibi yer tutucudan önceki klasör, NN yerine ilk faz alınır. */
const paths = text => [...text.matchAll(/(?<![\w./-])(?:src|scripts|tests|docs|drizzle|public)\/[\w./{},[\]-]*/g)]
  .flatMap(([path]) => {
    const group = path.match(/^(.*)\{([^}]*)\}(.*)$/)
    return group ? group[2].split(',').map(part => group[1] + part + group[3]) : [path]
  })
  .map(path => path.replace(/[.,]+$/, '').replace(/\bNN\b/, '01'))
const checkPaths = (file, text) => {
  for (const path of new Set(paths(text))) check(existsSync(new URL(path, root)), file + ' olmayan bir yolu gösteriyor: ' + path)
}

function checkFiles() {
  const base = read('CLAUDE.md')
  const state = read('docs/STATE.md')
  check(base.trim().split('\n').length <= 40 && base.length <= 2400, 'CLAUDE.md uzun. İş akışlarını ilgili skill veya kurala taşı.')
  check(!/(^|\s)@(?:\.?\/|docs\/|README)/m.test(base), 'CLAUDE.md otomatik toplu içe aktarım içeriyor.')
  check(state.trim().split('\n').length <= 14 && state.length <= 4500, 'STATE kaydını 14 satıra ve 4500 karaktere indir. Yollar docs/YOLLAR.md içine gider.')
  const decisions = read('docs/DECISIONS.md')
  check(decisions.trim().length > 0, 'Karar özeti eksik.')
  const map = read('docs/YOLLAR.md')
  checkPaths('docs/YOLLAR.md', map)
  for (const [, titles] of map.matchAll(/^- Karar: (.+)$/gm)) {
    for (const title of titles.split(' | ')) check(decisions.includes('\n## ' + title + '\n'), 'docs/YOLLAR.md olmayan bir kararı gösteriyor: ' + title)
  }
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
  // Manuel skill'i yalnız kullanıcı çağırır. Diğerlerinin açıklaması her oturumda yüklenir, bu yüzden kısa kalır.
  const manual = ['tavla-faz', 'tavla-kontrol', 'tavla-devir']
  const skills = list('.claude/skills').filter(n => n.startsWith('tavla-'))
  for (const skill of manual) check(skills.includes(skill), 'Eksik skill: ' + skill)
  for (const skill of skills) {
    const s = read('.claude/skills/' + skill + '/SKILL.md')
    const front = s.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? ''
    const description = front.match(/^description: (.+)$/m)?.[1] ?? ''
    check(front.split('\n').includes('name: ' + skill), 'Skill adı uyuşmuyor: ' + skill)
    check(description.length > 0 && description.length <= 220, 'Skill açıklaması eksik veya uzun: ' + skill)
    check(/^disable-model-invocation: true$/m.test(front) === manual.includes(skill), 'Skill çağrı türünü kontrol et: ' + skill)
    check(s.length <= 3000, 'Skill uzun, ayrıntıyı belgeye taşı: ' + skill)
    checkPaths('Skill ' + skill, s)
  }
  for (const skill of ['tavla-faz', 'tavla-kontrol']) check(read('.claude/skills/' + skill + '/SKILL.md').includes('$ARGUMENTS'), 'Faz argümanı eksik: ' + skill)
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
    console.log('OK · ' + phases.length + ' faz · ' + rules.length + ' koşullu kural · ' + skills.length + ' skill')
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

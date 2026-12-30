// Önizleme sayfalarını çeken betiklerin ortak sunucusu ve tarayıcısı.
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium, webkit } from '@playwright/test'

const kok = fileURLToPath(new URL('../', import.meta.url))
const PORT = 3200

const hazir = async url => (await fetch(url).catch(() => null))?.ok ?? false

/** Verilen adresi kullanır, adres yoksa geçici bir `next dev` açar. */
export async function sunucuAc(adres) {
  if (adres) return { url: adres, kapat() {} }
  const cikti = []
  const surec = spawn('next', ['dev', '-p', String(PORT)], { cwd: kok, stdio: ['ignore', 'pipe', 'pipe'] })
  surec.stdout.on('data', x => cikti.push(x))
  surec.stderr.on('data', x => cikti.push(x))
  const url = 'http://localhost:' + PORT
  for (let i = 0; i < 120 && surec.exitCode === null; i++) {
    if (await hazir(url)) return { url, kapat: () => surec.kill() }
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  surec.kill()
  throw new Error('Geliştirme sunucusu açılmadı. Açık bir `pnpm dev` varsa --url http://localhost:3000 ekle.\n' + Buffer.concat(cikti).toString().slice(-800))
}

/** Mac'te 3D masa ekran kartıyla, diğer ortamlarda Chromium'un yazılım çizicisiyle çizilir. */
export const tarayiciAc = (motor = 'chromium') => motor === 'webkit' ? webkit.launch() : chromium.launch({ args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] })

/** Yazı tipleri ve varsa 3D masa yüklenene kadar bekler, geliştirici düğmesini gizler. */
export async function sayfaHazir(sayfa) {
  await sayfa.addStyleTag({ content: 'nextjs-portal{display:none}' })
  await sayfa.evaluate(() => document.fonts.ready)
  await sayfa.waitForFunction(() => !document.querySelector('[data-hazir="false"]'))
}

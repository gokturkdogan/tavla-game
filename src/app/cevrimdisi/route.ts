import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { brand } from '@/brand'
import { defaultLocale, localeCookie, locales } from '@/i18n/locale'
import { ortak } from '@/i18n/messages/ortak'
import { pwa } from '@/i18n/messages/pwa'
import { offlinePath } from '@/pwa/policy'
import { contentPolicy } from '@/security'

// Derlemede bir kez üretilir ve servis çalışanıyla saklanır. Tek dosyadır: yazı tipi, biçim ve betik içindedir,
// yalnız masa görselini aynı önbellekten alır. Oturum, ad veya maç bilgisi taşımaz.
export const dynamic = 'force-static'

const { petrol, sedef, pirinc } = brand.colors
const font = async (file: string) => `url(data:font/woff2;base64,${(await readFile(join(process.cwd(), 'src/app/fonts', file))).toString('base64')}) format("woff2")`

/** Dil, uygulamadaki sırayla seçilir: cihazdaki seçim, tarayıcı dili, Türkçe. */
const script = `
var known = ${JSON.stringify(locales)}
var saved = document.cookie.split('; ').find(function (item) { return item.indexOf('${localeCookie}=') === 0 })
var wanted = [saved && saved.split('=')[1]].concat((navigator.languages || []).map(function (tag) { return tag.slice(0, 2).toLowerCase() }))
var locale = wanted.find(function (item) { return known.indexOf(item) >= 0 }) || '${defaultLocale}'
document.documentElement.lang = locale
document.title = ${JSON.stringify(Object.fromEntries(locales.map(locale => [locale, ortak[locale].baslik])))}[locale]
function retry() { location.pathname === '${offlinePath}' ? location.replace('/') : location.reload() }
addEventListener('online', retry)
document.addEventListener('visibilitychange', function () { if (!document.hidden && navigator.onLine) retry() })
document.addEventListener('click', function (event) { if (event.target.closest('button')) retry() })
`

const style = async () => `
@font-face{font-family:Onest;font-weight:400 700;src:${await font('onest-400-700.woff2')}}
@font-face{font-family:Cormorant;font-weight:600;src:${await font('cormorant-600.woff2')}}
*{box-sizing:border-box}
html{color-scheme:dark;background:${petrol};-webkit-text-size-adjust:100%}
body{display:grid;align-content:center;justify-items:center;gap:1rem;min-height:100vh;min-height:100dvh;margin:0;
  padding:calc(1rem + env(safe-area-inset-top,0px)) calc(1rem + env(safe-area-inset-right,0px)) calc(1rem + env(safe-area-inset-bottom,0px)) calc(1rem + env(safe-area-inset-left,0px));
  color:${sedef};font:1rem/1.5 Onest,system-ui,sans-serif;text-align:center}
img{width:min(100%,28rem);height:auto;max-height:45vh;max-height:45dvh;object-fit:contain}
main{display:grid;gap:1rem;max-width:26rem}
h1{margin:0;font:600 2.25rem/1.1 Cormorant,Georgia,serif}
p{margin:0;color:#c4cdbf}
button{min-height:3rem;padding:0 1.5rem;border:0;border-radius:.75rem;background:${pirinc};color:#24140e;font:600 1.0625rem Onest,system-ui,sans-serif;cursor:pointer}
button:focus-visible{outline:3px solid ${sedef};outline-offset:3px}
${locales.map(shown => locales.filter(other => other !== shown).map(other => `html[lang=${shown}] main[lang=${other}]{display:none}`).join('')).join('\n')}
@media (min-aspect-ratio:1/1) and (max-height:30rem){body{grid-template-columns:1fr 1fr;align-items:center}img{max-height:80dvh}}
`

const hash = (text: string) => `sha256-${createHash('sha256').update(text).digest('base64')}`

export async function GET(): Promise<Response> {
  const css = await style()
  const screens = locales.map(locale => {
    const { cevrimdisi, cevrimdisiMetin, tekrarDene } = pwa[locale]
    return `<main lang="${locale}"><h1>${cevrimdisi}</h1><p>${cevrimdisiMetin}</p><button type="button">${tekrarDene}</button></main>`
  })
  const page = `<!doctype html>
<html lang="${defaultLocale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="${petrol}">
<meta name="robots" content="noindex">
<title>${ortak[defaultLocale].baslik}</title>
<style>${css}</style>
</head>
<body>
<img src="/brand/masa.webp" width="1280" height="960" alt="">
${screens.join('\n')}
<script>${script}</script>
</body>
</html>
`
  // Sayfa derlemede sabitlenir, bu yüzden tek kullanımlık izin yerine içindeki betik ve biçimin özeti yazılır.
  const policy = contentPolicy({ scripts: [hash(script)], styles: [hash(css)], fonts: ['data:'] })
  return new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': policy } })
}

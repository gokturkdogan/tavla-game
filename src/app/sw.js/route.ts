import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { brand } from '@/brand'
import { cachedFiles, offlinePath, version } from '@/pwa/policy'

// Derlemede bir kez üretilir. Sürüm her derlemede değiştiği için tarayıcı yeni sürümü dosyanın farkından anlar.
export const dynamic = 'force-static'

export async function GET(): Promise<Response> {
  const source = await readFile(join(process.cwd(), 'src/pwa/worker.js'), 'utf8')
  const values = Object.entries({ version, offlinePath, files: cachedFiles, title: brand.name }).map(([name, value]) => `const ${name} = ${JSON.stringify(value)}\n`)
  return new Response(values.join('') + source, {
    headers: {
      'content-type': 'text/javascript; charset=utf-8',
      'cache-control': 'no-cache',
      'content-security-policy': "default-src 'self'",
    },
  })
}

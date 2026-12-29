import 'server-only'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

let pending: Promise<Buffer | null> | undefined

/** `pnpm marka:logo` çıktısı. Okunamazsa null döner, kod logosuz da gider. */
export const readLogo = () => pending ??= readFile(join(process.cwd(), 'src/server/mail/logo.gif')).catch(() => {
  console.error('E-posta logosu okunamadı')
  return null
})

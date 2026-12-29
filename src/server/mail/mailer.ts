import 'server-only'
import { createTransport } from 'nodemailer'
import { brand } from '@/brand'
import type { AccountEnv } from '@/server/env'
import { logoCid, type Mail } from './login-code'
import { readLogo } from './logo'

/** Teslim edilemeyen her durumda hata atar. */
export type Mailer = (mail: Mail) => Promise<void>

const TIMEOUT_MS = 8_000

/** Gmail SMTP. Bağlantı baştan TLS'tir. Gönderen, Gmail'in izin verdiği tek adres olan hesabın kendisidir. */
export function gmailMailer({ user, appPassword }: NonNullable<AccountEnv['gmail']>): Mailer {
  const transport = createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass: appPassword },
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
    disableFileAccess: true,
    disableUrlAccess: true,
  })
  return async ({ to, subject, html, text }) => {
    const logo = await readLogo()
    const message = {
      from: { name: brand.name, address: user }, to: { name: '', address: to }, subject, html, text,
      attachments: logo ? [{ cid: logoCid, filename: 'tavla.gif', content: logo, contentType: 'image/gif', contentDisposition: 'inline' as const }] : [],
      xMailer: false as const, headers: { 'Auto-Submitted': 'auto-generated' },
    }
    let failure = ''
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await transport.sendMail(message)
        return
      } catch (error) {
        const { code, responseCode } = error as { code?: string; responseCode?: number }
        failure = String(responseCode ?? code ?? 'bilinmiyor')
        // Kalıcı ret ve yanlış şifre yeniden denenmez. Aynı kodun iki kez gitmesi zararsızdır.
        if (code === 'EAUTH' || (responseCode && responseCode >= 500)) break
      }
    }
    // Hata mesajı alıcı adresini içerebilir, yalnız kod yazılır. Anlamları docs/HESAP.md içinde.
    console.error('E-posta gönderilemedi ·', failure)
    throw new Error('E-posta gönderilemedi')
  }
}

const shared = globalThis as typeof globalThis & { sedefMailbox?: { mail: Mail; at: Date }[] }

/** Yalnız geliştirmede dolar. `/onizleme/posta` gösterir, sunucu kapanınca silinir. */
export const capturedMail = () => (shared.sedefMailbox ??= [])

const captureMailer: Mailer = async mail => {
  capturedMail().unshift({ mail, at: new Date() })
  capturedMail().splice(20)
}

/** Üretimde Gmail ayarı yoksa null döner ve giriş kapalı kalır. Kod hiçbir ortamda loga yazılmaz. */
export function createMailer(env: AccountEnv): Mailer | null {
  if (env.gmail) return gmailMailer(env.gmail)
  return process.env.NODE_ENV === 'development' ? captureMailer : null
}

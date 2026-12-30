import { locales } from '@/i18n/locale'
import { friendRequestMail } from '@/server/mail/friend-request'
import { logoCid, type Mail } from '@/server/mail/letter'
import { loginCodeMail } from '@/server/mail/login-code'
import { capturedMail } from '@/server/mail/mailer'

export const dynamic = 'force-dynamic'

function Letter({ mail }: { mail: Mail }) {
  return (
    <>
      <h2 style={{ margin: '0.25rem 0 0.5rem', fontSize: '1.5rem' }}>{mail.subject}</h2>
      <iframe title={mail.subject} srcDoc={mail.html.replace(`cid:${logoCid}`, '/onizleme/posta/logo.gif')} sandbox="allow-same-origin" style={{ width: '100%', height: '50rem', border: 0 }} />
    </>
  )
}

/** Yalnız geliştirmede açılan posta kutusu. Gmail ayarı yokken gönderilen e-postalar burada görünür, altında iki dilin örnekleri durur. */
export default function MailboxPreview() {
  const mails = capturedMail()
  return (
    <main style={{ display: 'grid', gap: '1rem', maxWidth: '40rem', margin: 'auto', padding: '1rem' }}>
      <h1>Posta kutusu</h1>
      {mails.length === 0 && <p>Henüz e-posta yok. Kod isteyince sayfayı yenile.</p>}
      {mails.map(({ mail, at }) => (
        <article key={at.getTime()}>
          <p>{at.toLocaleTimeString('tr')} · {mail.to}</p>
          <Letter mail={mail} />
        </article>
      ))}
      <h1>Örnekler</h1>
      {locales.map(locale => <article key={locale} data-ornek={locale}><Letter mail={loginCodeMail('ornek@example.test', '482913', locale)} /></article>)}
      {locales.map(locale => <article key={locale} data-ornek={`istek-${locale}`}><Letter mail={friendRequestMail('ornek@example.test', 'Şakir Usta', locale)} /></article>)}
    </main>
  )
}

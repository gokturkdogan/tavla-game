import { capturedMail } from '@/server/mail/mailer'

export const dynamic = 'force-dynamic'

/** Yalnız geliştirmede açılan posta kutusu. Gmail ayarı yokken gönderilen kodlar burada görünür. */
export default function MailboxPreview() {
  const mails = capturedMail()
  return (
    <main style={{ display: 'grid', gap: '1rem', maxWidth: '40rem', margin: 'auto', padding: '1rem' }}>
      <h1>Posta kutusu</h1>
      {mails.length === 0 && <p>Henüz e-posta yok. Kod isteyince sayfayı yenile.</p>}
      {mails.map(({ mail, at }) => (
        <article key={at.getTime()}>
          <p>{at.toLocaleTimeString('tr')} · {mail.to}</p>
          <h2 style={{ margin: '0.25rem 0 0.5rem', fontSize: '1.5rem' }}>{mail.subject}</h2>
          <iframe title={mail.subject} srcDoc={mail.html} sandbox="" style={{ width: '100%', height: '19rem', border: 0 }} />
        </article>
      ))}
    </main>
  )
}

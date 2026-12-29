// smtp.gmail.com yerine bu süreçteki küçük bir SMTP sunucusuna bağlanır. Hiçbir e-posta internete çıkmaz.
import dns from 'node:dns'
import net from 'node:net'
import tls from 'node:tls'

const HOST = 'smtp.gmail.com'

export type SentMail = { login: string; to: string; headers: string; subject: string; text: string; html: string; images: { id: string; type: string; size: number }[] }
/** Komuta hazır yanıt yerine verilecek yanıt, örneğin `535 ...`. */
type Answer = (command: string) => string | undefined

export async function fakeGmail(onMail: (mail: SentMail) => void, answer: Answer = () => undefined): Promise<void> {
  const server = net.createServer(socket => serve(socket, onMail, answer))
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  server.unref()
  const { port } = server.address() as net.AddressInfo

  type Resolve = (host: string, done: (error: null, addresses: string[]) => void) => void
  const resolver = dns.Resolver.prototype as unknown as Record<'resolve4' | 'resolve6', Resolve>
  for (const [name, addresses] of [['resolve4', ['127.0.0.1']], ['resolve6', []]] as const) {
    const original = resolver[name]
    resolver[name] = function (host, done) { return host === HOST ? done(null, [...addresses]) : original.call(this, host, done) }
  }
  const connect = tls.connect as (options: tls.ConnectionOptions, ready?: () => void) => tls.TLSSocket
  Object.assign(tls, {
    connect(options: tls.ConnectionOptions, ready?: () => void) {
      if (options.servername !== HOST) return connect(options, ready)
      // Uygulama gerçek sunucuya yalnız baştan TLS ve sertifika denetimiyle gitmelidir.
      if (options.port !== 465 || options.rejectUnauthorized === false) throw new Error('Güvensiz Gmail bağlantısı')
      return net.connect(port, '127.0.0.1', ready)
    },
  })
}

function serve(socket: net.Socket, onMail: (mail: SentMail) => void, answer: Answer) {
  const say = (line: string) => socket.write(line + '\r\n')
  const mail = { login: '', to: '' }
  let buffer = ''
  let reading = false
  socket.setEncoding('latin1').on('error', () => {}).on('data', (chunk: string) => {
    buffer += chunk
    for (;;) {
      const end = reading ? '\r\n.\r\n' : '\r\n'
      const at = buffer.indexOf(end)
      if (at < 0) return
      const line = buffer.slice(0, at)
      buffer = buffer.slice(at + end.length)
      if (reading) {
        reading = false
        onMail({ ...mail, ...parse(line.replace(/^\.\./gm, '.')) })
        say('250 2.0.0 OK')
        continue
      }
      const [command = '', ...rest] = line.split(' ')
      const reply = answer(command.toUpperCase())
      if (reply) say(reply)
      else if (/^EHLO$/i.test(command)) say('250-smtp.gmail.com\r\n250 AUTH PLAIN')
      else if (/^AUTH$/i.test(command)) { mail.login = Buffer.from(rest[1] ?? '', 'base64').toString().slice(1).replace('\0', ':'); say('235 2.7.0 Accepted') }
      else if (/^MAIL$/i.test(command)) say('250 2.1.0 OK')
      else if (/^RCPT$/i.test(command)) { mail.to = /<(.*)>/.exec(line)?.[1] ?? ''; say('250 2.1.5 OK') }
      else if (/^DATA$/i.test(command)) { reading = true; say('354 Go ahead') }
      else if (/^QUIT$/i.test(command)) { say('221 2.0.0 Bye'); socket.end() }
      else say('250 OK')
    }
  })
  say('220 smtp.gmail.com ESMTP')
}

/** İç içe multipart gövdenin yaprakları. */
function leaves(raw: string): [headers: string, body: string][] {
  const [headers, body] = split(raw)
  const boundary = /^Content-Type: multipart\/.*boundary="([^"]+)"/m.exec(headers)?.[1]
  if (!boundary) return [[headers, body]]
  return body.split('--' + boundary).slice(1, -1).flatMap(part => leaves(part.replace(/^\r\n/, '')))
}

/** Uygulamanın ürettiği iletiyi okur. */
function parse(raw: string): Omit<SentMail, 'login' | 'to'> {
  const [headers] = split(raw)
  const parts = leaves(raw)
  const content = (type: string) => {
    const [head, data] = parts.find(([head]) => head.includes(type)) ?? ['', '']
    return decode(data.replace(/\r\n$/, ''), /base64/i.test(head) ? 'B' : /quoted-printable/i.test(head) ? 'Q' : '')
  }
  const subject = /^Subject: (.*)$/m.exec(headers)?.[1] ?? ''
  return {
    headers,
    subject: subject.replace(/(\?=)\s+(=\?)/g, '$1$2').replace(/=\?UTF-8\?([BQ])\?(.*?)\?=/gi, (_, kind: string, data: string) => decode(kind.toUpperCase() === 'Q' ? data.replace(/_/g, ' ') : data, kind.toUpperCase())).trim(),
    text: content('text/plain'),
    html: content('text/html'),
    images: parts.flatMap(([head, data]) => {
      const type = /^Content-Type: (image\/\w+)/m.exec(head)?.[1]
      return type ? [{ id: /^Content-ID: <(.*)>$/im.exec(head)?.[1] ?? '', type, size: Buffer.from(data, 'base64').length }] : []
    }),
  }
}

/** Başlıklar ile gövdeyi ayırır, bölünmüş başlık satırlarını birleştirir. */
function split(raw: string): [headers: string, body: string] {
  const at = raw.indexOf('\r\n\r\n')
  return [raw.slice(0, at).replace(/\r\n[ \t]+/g, ' '), raw.slice(at + 4)]
}

function decode(data: string, kind: string): string {
  if (kind === 'B') return Buffer.from(data, 'base64').toString()
  if (kind !== 'Q') return Buffer.from(data, 'latin1').toString()
  return Buffer.from(data.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16))), 'latin1').toString()
}

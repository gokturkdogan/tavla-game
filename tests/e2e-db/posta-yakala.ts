// next start sürecine yüklenir. Gmail'e giden e-postayı dosyaya yazar.
import { appendFileSync, mkdirSync } from 'node:fs'
import { fakeGmail } from '../sahte-gmail.ts'

const outbox = new URL('../../.artifacts/e2e-posta/', import.meta.url)
mkdirSync(outbox, { recursive: true })
await fakeGmail(mail => appendFileSync(new URL(encodeURIComponent(mail.to), outbox), JSON.stringify(mail) + '\n'))

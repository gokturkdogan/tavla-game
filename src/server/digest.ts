import 'server-only'
import { createHmac } from 'node:crypto'

/** Kısa ve tahmin edilebilir değerlerin gizli anahtarlı özeti. Anahtar olmadan veritabanındaki özet denenerek çözülemez. */
export type Digest = (purpose: string, value: string) => string

export const createDigest = (secret: string): Digest => (purpose, value) =>
  createHmac('sha256', secret).update(`${purpose}:${value}`).digest('hex')

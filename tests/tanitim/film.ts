import { statSync } from 'node:fs'
import type { Page } from '@playwright/test'
import sharp from 'sharp'

type Shot = { readonly at: number; readonly image: Buffer }
export type Track = { readonly width: number; readonly height: number; readonly shots: readonly Shot[] }

/** Sayfanın ekrana çizdiği kareleri gerçek zamanlarıyla toplar. Kareler yeniden zamanlanmaz, beklemeler kesilmez. */
export async function film(page: Page): Promise<() => Promise<Track>> {
  const { width, height } = page.viewportSize()!
  const cdp = await page.context().newCDPSession(page)
  const shots: Shot[] = []
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    shots.push({ at: metadata.timestamp! * 1000, image: Buffer.from(data, 'base64') })
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: width * 2, maxHeight: height * 2 })
  return async () => {
    await cdp.send('Page.stopScreencast')
    await cdp.detach()
    return { width, height, shots }
  }
}

/** Dar kenarın çıktıdaki pikseli. README'de yarısı kadar gösterilir, keskin ekranda net kalır. */
const NARROW = 400
const BEZEL = 12
const GAP = 40

/** Kayıtları yan yana telefon çerçevelerine koyup hareketli WebP yazar. */
export async function develop(path: string, tracks: readonly Track[], { from, to, fps = 25, quality = 80 }: { from: number; to: number; fps?: number; quality?: number }): Promise<void> {
  const [{ width, height }] = tracks as [Track]
  const scale = NARROW / Math.min(width, height)
  const screen = { width: Math.round(width * scale), height: Math.round(height * scale) }
  const phone = { width: screen.width + 2 * BEZEL, height: screen.height + 2 * BEZEL }
  const left = (i: number) => i * (phone.width + GAP)
  const svg = (size: { width: number; height: number }, body: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}">${body}</svg>`)
  const frame = svg(phone, `<rect x="1" y="1" width="${phone.width - 2}" height="${phone.height - 2}" rx="50" fill="#0b1517" stroke="#CAA76A" stroke-width="2"/>`)
  const corners = svg(screen, '<rect width="100%" height="100%" rx="39"/>')
  const empty = await sharp({ create: { width: left(tracks.length) - GAP, height: phone.height, channels: 4, background: '#0000' } })
    .composite(tracks.map((_, i) => ({ input: frame, left: left(i), top: 0 }))).png().toBuffer()

  const frames: { shots: Shot[]; delay: number }[] = []
  for (let at = from; at <= to; at += 1000 / fps) {
    const shots = tracks.map(track => track.shots.findLast(shot => shot.at <= at) ?? track.shots[0]!)
    const last = frames.at(-1)
    if (last?.shots.every((shot, i) => shot === shots[i])) last.delay += 1000 / fps
    else frames.push({ shots, delay: 1000 / fps })
  }
  const onPhone = (shot: Shot) => sharp(shot.image).resize(screen.width, screen.height, { fit: 'fill' }).ensureAlpha().composite([{ input: corners, blend: 'dest-in' }]).png().toBuffer()
  const images = await Promise.all(frames.map(async ({ shots }) => {
    const screens = await Promise.all(shots.map(async (shot, i) => ({ input: await onPhone(shot), left: left(i) + BEZEL, top: BEZEL })))
    return sharp(empty).composite(screens).png({ compressionLevel: 1 }).toBuffer()
  }))
  await sharp(images, { join: { animated: true } }).webp({ quality, alphaQuality: 90, effort: 2, loop: 0, delay: frames.map(({ delay }) => Math.round(delay)) }).toFile(path)
  console.log(`${path.split('/').at(-1)} · ${frames.length} kare · ${((to - from) / 1000).toFixed(1)} sn · ${(statSync(path).size / 1024 / 1024).toFixed(2)} MB`)
}

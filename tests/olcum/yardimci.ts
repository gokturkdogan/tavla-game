import { mkdirSync, writeFileSync } from 'node:fs'
import type { Page } from '@playwright/test'

/** Sonucu hem loga hem `.artifacts/olcum` altına yazar. */
export function report(name: string, value: Record<string, unknown>): void {
  mkdirSync('.artifacts/olcum', { recursive: true })
  writeFileSync(`.artifacts/olcum/${name}.json`, JSON.stringify(value, null, 2) + '\n')
  console.log(`ÖLÇÜM · ${name} · ${JSON.stringify(value)}`)
}

export function percentile(values: readonly number[], rank: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  return Math.round((sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * rank) - 1)] ?? NaN) * 10) / 10
}
export const spread = (values: readonly number[]) => ({ n: values.length, p50: percentile(values, 0.5), p95: percentile(values, 0.95) })

/** Sayfanın ağdan aldığı sıkıştırılmış bayt. `stop` toplamları ve Three.js'in inip inmediğini verir. */
export async function watchTransfer(page: Page) {
  const session = await page.context().newCDPSession(page)
  await session.send('Network.enable')
  const sizes = new Map<string, { type: string; bytes: number }>()
  session.on('Network.responseReceived', event => sizes.set(event.requestId, { type: event.type, bytes: 0 }))
  session.on('Network.loadingFinished', event => { const item = sizes.get(event.requestId); if (item) item.bytes = event.encodedDataLength })
  const three: Promise<boolean>[] = []
  page.on('response', response => { if (/\.js(\?|$)/.test(response.url())) three.push(response.text().then(text => text.includes('WebGLShadowMap'), () => false)) })
  return async () => {
    const kb = (keep: (type: string) => boolean) => Math.round([...sizes.values()].filter(({ type }) => keep(type)).reduce((sum, { bytes }) => sum + bytes, 0) / 102.4) / 10
    return { toplamKB: kb(() => true), betikKB: kb(type => type === 'Script'), three: (await Promise.all(three)).some(Boolean) }
  }
}

export type Frame = { at: number; cost: number; width: number }
type Recorder = { kareler: Frame[]; boy: readonly [number, number] }
/** 3D çizim yapan her karenin anını ve ana iş parçacığı süresini tutar. Ürün koduna ölçüm kancası eklemez. */
export const recordFrames = (page: Page) => page.addInitScript(() => {
  const recorder = Object.assign(window, { olcum: { kareler: [], boy: [0, 0] } as unknown as Recorder }).olcum
  let draws = 0
  const { drawElements, drawElementsInstanced } = WebGL2RenderingContext.prototype
  WebGL2RenderingContext.prototype.drawElements = function (...args) { draws++; recorder.boy = [this.drawingBufferWidth, this.drawingBufferHeight]; return drawElements.apply(this, args) }
  WebGL2RenderingContext.prototype.drawElementsInstanced = function (...args) { draws++; return drawElementsInstanced.apply(this, args) }
  const original = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = callback => original(time => {
    const [before, start] = [draws, performance.now()]
    callback(time)
    if (draws > before) recorder.kareler.push({ at: time, cost: performance.now() - start, width: recorder.boy[0]! })
  })
})

export const takeFrames = (page: Page) => page.evaluate(() => {
  const { kareler, boy } = (window as unknown as { olcum: Recorder }).olcum
  return { frames: kareler.splice(0), size: boy }
})

/** Art arda gelen kareler arasındaki süre. Hareketler arasındaki beklemeler sayılmaz. */
export function intervals(frames: readonly { at: number }[], gap = 400): number[] {
  return frames.slice(1).map((frame, i) => frame.at - frames[i]!.at).filter(ms => ms > 0 && ms < gap)
}

/** Uyarlanan kalitenin izlediği yol. Tuval genişliği her değiştiğinde yeni satır açılır. */
export function byWidth(frames: readonly Frame[]): string[] {
  const runs: Frame[][] = []
  for (const frame of frames) {
    if (runs.at(-1)?.[0]!.width === frame.width) runs.at(-1)!.push(frame)
    else runs.push([frame])
  }
  return runs.map(run => { const { n, p50, p95 } = spread(intervals(run)); return `${run[0]!.width} px · ${n} kare · p50 ${p50} · p95 ${p95} ms` })
}

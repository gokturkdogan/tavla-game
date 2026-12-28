import { beforeEach, describe, expect, test, vi } from 'vitest'
import { defaultSettings, parseSettings } from '@/audio/settings'
import { createSound, type Sound } from '@/audio/sound'

type Started = { at: number; gain: number; pan: number; rate: number; loop: boolean; stopped: boolean; end: () => void }

/** Web Audio'nun yöneticinin dokunduğu kadarı. */
class FakeContext {
  state = 'suspended'
  currentTime = 0
  sampleRate = 8000
  destination = {}
  started: Started[] = []
  blocked = false
  private param = (value = 0) => ({ value, setTargetAtTime(this: { value: number }, next: number) { this.value = next } })
  private node = <T extends object>(more: T = {} as T) => ({ ...more, to: null as unknown, connect(this: { to: unknown }, next: unknown) { this.to = next; return next } })
  createGain = () => this.node({ gain: this.param(1) })
  createStereoPanner = () => this.node({ pan: this.param() })
  createWaveShaper = () => this.node({ curve: null })
  createDynamicsCompressor = () => this.node({ threshold: this.param(), knee: this.param(), ratio: this.param(), attack: this.param(), release: this.param() })
  createBuffer = () => ({ copyToChannel() {} })
  createBufferSource = () => {
    const { started } = this
    const record: Started = { at: 0, gain: 1, pan: 0, rate: 1, loop: false, stopped: false, end: () => source.onended?.() }
    const source = this.node({
      buffer: null, loop: false, playbackRate: this.param(1), onended: null as (() => void) | null,
      start(at = 0) {
        const gain = source.to as { gain: { value: number }; to?: { pan?: { value: number } } }
        started.push(Object.assign(record, { at, loop: source.loop, rate: source.playbackRate.value, gain: gain.gain.value, pan: gain.to?.pan?.value ?? 0 }))
      },
      stop() { record.stopped = true },
    })
    return source
  }
  resume = async () => { if (!this.blocked) this.state = 'running' }
  suspend = async () => { this.state = 'suspended' }
  close = async () => { this.state = 'closed' }
}

let contexts: FakeContext[]
let page: EventTarget & { hidden: boolean }
let view: EventTarget
let saved: Map<string, string>
let clock: number
let sound: Sound
let detach: () => void

const build = () => createSound({
  createContext: () => {
    contexts.push(new FakeContext())
    return contexts.at(-1) as unknown as AudioContext
  },
  window: view as Window, document: page as Document,
  store: () => ({ getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => { saved.set(key, value) } }) as Storage,
  now: () => clock, random: () => 0.5,
})
const touch = async (name = 'pointerup') => {
  view.dispatchEvent(new Event(name))
  await Promise.resolve()
}
const setHidden = async (hidden: boolean) => {
  page.hidden = hidden
  page.dispatchEvent(new Event('visibilitychange'))
  await Promise.resolve()
}
const heard = () => contexts.flatMap(context => context.started.filter(({ loop }) => !loop))

beforeEach(() => {
  vi.useFakeTimers()
  contexts = []
  page = Object.assign(new EventTarget(), { hidden: false })
  view = new EventTarget()
  saved = new Map()
  clock = 0
  sound = build()
  detach = sound.attach()
  return () => vi.useRealTimers()
})

describe('ses yöneticisi', () => {
  test('ilk dokunuşa kadar bağlam kurmaz ve önceki olayları sonradan çalmaz', async () => {
    expect(sound.play('zar')).toBe(false)
    expect(contexts).toHaveLength(0)
    await touch()
    expect(contexts).toHaveLength(1)
    expect(heard()).toHaveLength(0)
    expect(sound.play('zar')).toBe(true)
    await touch('keydown')
    expect(contexts).toHaveLength(1)
  })

  test('sessizken hiç çalmaz, sessiz açılışta bağlam bile kurmaz ve tercih kalıcıdır', async () => {
    await touch()
    sound.change({ muted: true })
    expect(sound.play('kir')).toBe(false)
    sound = build()
    sound.attach()
    await touch()
    expect(contexts).toHaveLength(1)
    expect(sound.getSettings().muted).toBe(true)
    sound.change({ muted: false, effects: 0.4 })
    await Promise.resolve()
    expect(sound.play('kir')).toBe(true)
    expect(build().getSettings()).toEqual({ ...defaultSettings, effects: 0.4 })
  })

  test('arka planda susar, dönüşte kaçan sesler yığılmaz', async () => {
    await touch()
    sound.play('kazanma')
    await setHidden(true)
    expect(contexts[0]!.state).toBe('suspended')
    expect(heard()[0]!.stopped).toBe(true)
    for (let i = 0; i < 20; i++) expect(sound.play('zar')).toBe(false)
    await setHidden(false)
    expect(contexts[0]!.state).toBe('running')
    expect(heard()).toHaveLength(1)
    expect(sound.play('zar')).toBe(true)
  })

  test('iOS bağlamı kesip bırakırsa sonraki dokunuş toparlar', async () => {
    await touch()
    const context = contexts[0]!
    context.state = 'interrupted'
    context.blocked = true
    clock = 5000
    expect(sound.play('pul')).toBe(false)
    await touch()
    expect(context.state).toBe('interrupted')
    context.blocked = false
    await touch('touchend')
    expect(context.state).toBe('running')
    expect(sound.play('pul')).toBe(true)
  })

  test('aynı anahtarlı olay bir kez duyulur, duyulamadıysa da sonradan çalmaz', async () => {
    sound.play('sira', { key: 'mac sira 1' })
    await touch()
    expect(sound.play('sira', { key: 'mac sira 1' })).toBe(false)
    expect(sound.play('sira', { key: 'mac sira 2' })).toBe(true)
    expect(sound.play('sira', { key: 'mac sira 2' })).toBe(false)
  })

  test('üst üste gelen zarlar sınırlanır, tekrarlar şiddet ve perdeyle ayrılır', async () => {
    await touch()
    let seed = 1
    const varied = createSound({
      createContext: () => { contexts.push(new FakeContext()); return contexts.at(-1) as unknown as AudioContext },
      window: view as Window, document: page as Document, store: () => { throw new Error('kapalı') },
      now: () => clock, random: () => (seed = seed * 48271 % 2147483647) / 2147483647,
    })
    varied.attach()
    await touch()
    for (let i = 0; i < 30; i++) varied.play('zar', { strength: 0.8, pan: 3, delay: i * 10 })
    const dice = heard()
    expect(dice).toHaveLength(30)
    expect(dice.filter(({ stopped }) => !stopped)).toHaveLength(6)
    expect(new Set(dice.map(({ rate }) => rate.toFixed(4))).size).toBeGreaterThan(20)
    expect(dice.every(({ gain, pan, rate }) => gain <= 0.8 && gain > 0.65 && pan === 1 && Math.abs(rate - 1) <= 0.04)).toBe(true)
    expect(dice.at(-1)!.at).toBeCloseTo(0.29)
    dice.at(-1)!.end()
    // Biten ses yer açar, yenisi için başkası kesilmez.
    varied.play('zar')
    expect(heard().filter(({ stopped }) => !stopped)).toHaveLength(7)
  })

  test('ortam sesi yalnız açılınca döner, kapanınca durur', async () => {
    await touch()
    const loops = () => contexts[0]!.started.filter(({ loop }) => loop)
    expect(loops()).toHaveLength(0)
    sound.change({ ambience: 0.5 })
    sound.change({ ambience: 0.7 })
    expect(loops()).toHaveLength(1)
    sound.change({ muted: true })
    expect(loops()[0]!.stopped).toBe(true)
  })

  test('ekran değişirken bağlam sürer, son ekran kapanınca bırakılır', async () => {
    await touch()
    detach()
    const next = sound.attach()
    vi.advanceTimersByTime(5000)
    expect(contexts[0]!.state).toBe('running')
    next()
    vi.advanceTimersByTime(5000)
    expect(contexts[0]!.state).toBe('closed')
    expect(sound.play('pul')).toBe(false)
  })
})

test('bozuk kayıtlı tercih varsayılana döner', () => {
  for (const text of [null, '', '{', 'null', '[]', '"a"']) expect(parseSettings(text)).toEqual(defaultSettings)
  expect(parseSettings('{"muted":true,"master":7,"effects":0.3,"ambience":"1"}')).toEqual({ ...defaultSettings, muted: true, effects: 0.3 })
})

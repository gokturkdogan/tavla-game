import { defaultSettings, loadSettings, saveSettings, type SoundSettings } from './settings'
import { recipes, soundNames, synthesize, type SoundName } from './synth'

export type Effect = Exclude<SoundName, 'ortam'>
type PlayOptions = {
  /** Çarpma şiddeti, 0–1. */
  strength?: number
  /** -1 sol, 1 sağ. */
  pan?: number
  /** Milisaniye. */
  delay?: number
  /** Aynı anahtar bir daha çalmaz. Sunucudan yinelenen olay ikinci kez duyulmaz. */
  key?: string
}

/** Aynı anda duyulabilecek en çok ses. Dolunca en eskisi yer açar. */
const VOICES = 10
const PER_SOUND: Partial<Record<Effect, number>> = { zar: 6, pul: 4 }
/** Uyandırma isteğinden bu kadar sonra bağlam hâlâ çalışmıyorsa ses sıraya konmaz, düşer. */
const WAKE_MS = 400
const KEYS = 200

/**
 * Efekt ve ortam kanalları, ana düzey ve tepe sınırı.
 * Sıkıştırıcı üst üste binen vuruşları toplar, ardından gelen eğri çıkışı kesin olarak 1'in altında tutar.
 */
export function buildGraph(context: BaseAudioContext) {
  const master = context.createGain()
  const effects = context.createGain()
  const ambience = context.createGain()
  const press = context.createDynamicsCompressor()
  press.threshold.value = -9
  press.knee.value = 4
  press.ratio.value = 12
  press.attack.value = 0.002
  press.release.value = 0.12
  const ceiling = context.createWaveShaper()
  ceiling.curve = Float32Array.from({ length: 1025 }, (_, i) => {
    const x = i / 512 - 1
    const over = Math.max(0, Math.abs(x) - 0.7)
    return Math.sign(x) * (Math.min(0.7, Math.abs(x)) + 0.25 * Math.tanh(over / 0.25))
  })
  effects.connect(master)
  ambience.connect(master)
  master.connect(press).connect(ceiling).connect(context.destination)
  return { master, effects, ambience }
}

type Host = {
  createContext: () => AudioContext
  window: Pick<Window, 'addEventListener' | 'removeEventListener'>
  document: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>
  store: () => Storage
  now: () => number
  random: () => number
}
type Voice = { name: Effect; source: AudioBufferSourceNode; gain: GainNode }

/** Tarayıcı ses başlatmayı yalnız bu etkileşimlerde kabul eder. */
const gestures = ['pointerup', 'touchend', 'click', 'keydown'] as const

/** Sayfadaki tek ses yöneticisi. İlk dokunuşa kadar ses bağlamı hiç kurulmaz. */
export function createSound(host: Host) {
  let settings: SoundSettings | null = null
  let context: AudioContext | null = null
  let graph: ReturnType<typeof buildGraph> | null = null
  let loop: AudioBufferSourceNode | null = null
  let wokenAt = -Infinity
  let users = 0
  let closing: ReturnType<typeof setTimeout> | undefined
  let warming: ReturnType<typeof setTimeout> | undefined
  const buffers = new Map<string, AudioBuffer>()
  const lastVariant = new Map<SoundName, number>()
  const played = new Set<string>()
  const listeners = new Set<() => void>()
  let voices: Voice[] = []

  const current = () => (settings ??= loadSettings(host.store))

  function bufferOf(name: SoundName, variant: number): AudioBuffer {
    const id = `${name}${variant}`
    const known = buffers.get(id)
    if (known) return known
    const data = synthesize(name, variant, context!.sampleRate)
    const buffer = context!.createBuffer(1, data.length, context!.sampleRate)
    buffer.copyToChannel(data, 0)
    buffers.set(id, buffer)
    return buffer
  }

  /** Sesleri dokunuşu bekletmeden, birer birer önceden üretir. */
  function warm() {
    const waiting = soundNames.filter(name => name !== 'ortam')
      .flatMap(name => Array.from({ length: recipes[name].variants }, (_, variant) => [name, variant] as const))
    const next = () => {
      const item = waiting.shift()
      if (!item || !context) return
      bufferOf(...item)
      warming = setTimeout(next, 16)
    }
    warming = setTimeout(next, 0)
  }

  function applyLevels() {
    if (!context || !graph) return
    const { muted, master, effects, ambience } = current()
    // Kulak düzeyi karesel duyar, kaydırıcının ortası yarı ses gibi gelir.
    const set = (gain: GainNode, level: number) => gain.gain.setTargetAtTime(level ** 2, context!.currentTime, 0.02)
    set(graph.master, muted ? 0 : master)
    set(graph.effects, effects)
    set(graph.ambience, ambience)
    const wanted = !muted && master > 0 && ambience > 0
    if (wanted && !loop) {
      loop = context.createBufferSource()
      loop.buffer = bufferOf('ortam', 0)
      loop.loop = true
      loop.connect(graph.ambience)
      loop.start()
    } else if (!wanted && loop) {
      loop.stop(context.currentTime + 0.15)
      loop = null
    }
  }

  function wake() {
    if (current().muted || host.document.hidden) return
    if (!context) {
      context = host.createContext()
      graph = buildGraph(context)
      applyLevels()
      warm()
    }
    // iOS telefon görüşmesinden sonra bağlamı 'interrupted' bırakır, her dokunuş yeniden dener.
    if (context.state !== 'running') {
      wokenAt = host.now()
      context.resume().catch(() => {})
    }
  }

  function stopVoice(voice: Voice) {
    voices = voices.filter(other => other !== voice)
    voice.gain.gain.setTargetAtTime(0, context!.currentTime, 0.004)
    voice.source.stop(context!.currentTime + 0.03)
  }

  function onVisibility() {
    if (!context) return
    if (host.document.hidden) {
      // Yarım kalan sesler dönüşte sürmesin.
      for (const voice of voices) stopVoice(voice)
      context.suspend().catch(() => {})
    } else {
      wokenAt = host.now()
      context.resume().catch(() => {})
    }
  }

  function close() {
    clearTimeout(warming)
    void context?.close().catch(() => {})
    context = graph = loop = null
    voices = []
    buffers.clear()
  }

  return {
    /** Ses kullanan ekran açıkken etkileşimleri dinler. Son ekran kapanınca bağlam bırakılır. */
    attach(): () => void {
      clearTimeout(closing)
      if (users++ === 0) {
        for (const name of gestures) host.window.addEventListener(name, wake, { capture: true, passive: true })
        host.document.addEventListener('visibilitychange', onVisibility)
      }
      return () => {
        if (--users > 0) return
        for (const name of gestures) host.window.removeEventListener(name, wake, { capture: true })
        host.document.removeEventListener('visibilitychange', onVisibility)
        // Lobiden maça geçerken ekran değişir, bağlam aynı kalsın diye kısa süre beklenir.
        closing = setTimeout(close, 2000)
      }
    },

    /** Çalındıysa true. Sessizde, arka planda ve ilk dokunuştan önce olay düşer, biriktirilmez. */
    play(name: Effect, { strength = 1, pan = 0, delay = 0, key }: PlayOptions = {}): boolean {
      if (key !== undefined) {
        if (played.has(key)) return false
        played.add(key)
        if (played.size > KEYS) played.delete(played.values().next().value!)
      }
      const { muted, master, effects } = current()
      if (!context || !graph || muted || master === 0 || effects === 0 || host.document.hidden) return false
      if (context.state !== 'running' && host.now() - wokenAt > WAKE_MS) return false

      const same = voices.filter(voice => voice.name === name)
      const oldest = same.length >= (PER_SOUND[name] ?? 1) ? same[0] : voices.length >= VOICES ? voices[0] : undefined
      if (oldest) stopVoice(oldest)

      const { variants } = recipes[name]
      const before = lastVariant.get(name)
      const variant = before === undefined || variants === 1
        ? Math.floor(host.random() * variants)
        : (before + 1 + Math.floor(host.random() * (variants - 1))) % variants
      lastVariant.set(name, variant)

      const source = context.createBufferSource()
      const gain = context.createGain()
      const side = context.createStereoPanner()
      const vary = variants > 1 ? host.random() * 2 - 1 : 0
      source.buffer = bufferOf(name, variant)
      source.playbackRate.value = 1 + vary * 0.04
      gain.gain.value = Math.min(1, Math.max(0, strength)) * (1 - 0.12 * host.random() * Math.abs(vary))
      side.pan.value = Math.min(1, Math.max(-1, pan))
      source.connect(gain).connect(side).connect(graph.effects)
      const voice: Voice = { name, source, gain }
      source.onended = () => { voices = voices.filter(other => other !== voice) }
      voices.push(voice)
      source.start(context.currentTime + delay / 1000)
      return true
    },

    getSettings: current,
    change(next: Partial<SoundSettings>) {
      settings = { ...current(), ...next }
      saveSettings(host.store, settings)
      if (!settings.muted) wake()
      applyLevels()
      for (const listener of listeners) listener()
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}

export type Sound = ReturnType<typeof createSound>
export const serverSettings = () => defaultSettings

/** iOS'ta zil sessizdeyken susar ve çalan müziği kesmez. */
function quietSession() {
  const session = (navigator as { audioSession?: { type: string } }).audioSession
  if (session) session.type = 'ambient'
}

let shared: Sound | null = null
/** Yalnız tarayıcıda, etki veya olay içinde çağrılır. */
export const sound = (): Sound => (shared ??= createSound({
  createContext: () => {
    quietSession()
    return new AudioContext({ latencyHint: 'interactive' })
  },
  window, document, store: () => window.localStorage, now: () => performance.now(), random: Math.random,
}))

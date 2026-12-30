// Tüm sesler burada, süzülmüş gürültü, kısa darbe ve sönümlenen rezonanstan üretilir. Kayıt veya telifli örnek yoktur.
// Web Audio kullanmaz, sonuç düz örnek dizisidir. Aynı ad ve sıra her cihazda aynı sesi verir.

export const soundNames = ['zar', 'pul', 'kir', 'cep', 'sira', 'kabul', 'eslesme', 'kazanma', 'kayip', 'ortam', 'ikram', 'altin', 'puan', 'balon', 'sandik'] as const
export type SoundName = (typeof soundNames)[number]

/** Frekans, şiddet ve sesin 1/e'ye indiği süre. */
type Mode = readonly [hz: number, gain: number, decay: number]
type Burst = { low: number; high: number; gain: number; decay: number; attack?: number }

function seeded(seed: number): () => number {
  let state = seed | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

class Sketch {
  readonly data: Float32Array<ArrayBuffer>
  constructor(readonly rate: number, seconds: number, readonly random: () => number) {
    this.data = new Float32Array(Math.round(rate * seconds))
  }

  /** Ortalama etrafında küçük, tekrarlanabilir sapma. */
  near(value: number, spread: number): number {
    return value * (1 + (this.random() * 2 - 1) * spread)
  }

  private each(at: number, seconds: number, sample: (time: number) => number) {
    const first = Math.round(at * this.rate)
    const last = Math.min(this.data.length, first + Math.round(seconds * this.rate))
    for (let i = first; i < last; i++) this.data[i]! += sample((i - first) / this.rate)
  }

  /** Vurulan gövdenin çınlaması. */
  ring(at: number, modes: readonly Mode[], level = 1) {
    for (const [hz, gain, decay] of modes) {
      const step = 2 * Math.PI * hz
      this.each(at, decay * 7, time => level * gain * Math.sin(step * time) * Math.exp(-time / decay))
    }
  }

  /** İki tek kutuplu süzgeçle bantlanan kısa gürültü. */
  burst(at: number, { low, high, gain, decay, attack = 0.0006 }: Burst) {
    const [a, b] = [1 - Math.exp(-2 * Math.PI * high / this.rate), 1 - Math.exp(-2 * Math.PI * low / this.rate)]
    let [first, second, base] = [0, 0, 0]
    this.each(at, attack + decay * 7, time => {
      first += a * (this.random() * 2 - 1 - first)
      second += a * (first - second)
      base += b * (second - base)
      return gain * (second - base) * Math.min(1, time / attack) * Math.exp(-Math.max(0, time - attack) / decay)
    })
  }

  /** Perdesi `seconds` içinde kayan, sonra yeni perdede sönen yumuşak ton. */
  glide(at: number, from: number, to: number, gain: number, seconds: number, decay: number) {
    let turn = 0
    this.each(at, seconds + decay * 7, time => {
      turn += 2 * Math.PI * from * (to / from) ** Math.min(1, time / seconds) / this.rate
      return gain * Math.sin(turn) * Math.min(1, time / 0.005) * Math.exp(-Math.max(0, time - seconds * 0.6) / decay)
    })
  }

  /** Kanun teli gibi çekilen tel, Karplus-Strong döngüsü. */
  pluck(at: number, hz: number, gain: number, seconds: number, softness = 0.5) {
    // Döngüdeki ortalama süzgeci yarım örnek gecikme ekler.
    const delay = this.rate / hz - 0.5
    const line = Float32Array.from({ length: Math.ceil(delay) + 2 }, () => this.random() * 2 - 1)
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < line.length; i++) line[i] = line[i]! * (1 - softness) + line[i - 1]! * softness
    // Ortalaması sıfırlanmazsa döngüde sabit bir kayma kalır.
    const mean = line.reduce((sum, value) => sum + value, 0) / line.length
    line.forEach((value, i) => { line[i] = value - mean })
    const keep = 0.001 ** (1 / (hz * seconds))
    const whole = Math.floor(delay)
    const part = delay - whole
    let [write, last] = [0, 0]
    const read = (back: number) => line[(write - back + 2 * line.length) % line.length]!
    this.each(at, seconds, time => {
      const value = read(whole) * (1 - part) + read(whole + 1) * part
      line[write] = keep * 0.5 * (value + last)
      last = value
      write = (write + 1) % line.length
      return gain * value * Math.min(1, time / 0.0015)
    })
  }
}

/** Pirinç kâse, oranları tam kat olmadığı için telden ayrılır. */
const brass = (hz: number, decay: number): Mode[] => [
  [hz, 1, decay], [hz * 2.76, 0.45, decay * 0.55], [hz * 5.4, 0.22, decay * 0.3], [hz * 1.004, 0.35, decay * 0.9],
]
/** Ahşap kasanın gövdesi. */
const wood = (hz: number, decay: number): Mode[] => [[hz, 1, decay], [hz * 1.63, 0.6, decay * 0.75], [hz * 2.41, 0.35, decay * 0.5]]

type Recipe = {
  seconds: number
  /** Aynı olay peş peşe gelince sırayla değişen çeşitler. */
  variants: number
  /** Diğer seslere göre en yüksek düzey. */
  peak: number
  draw: (sketch: Sketch) => void
}

export const recipes: Record<SoundName, Recipe> = {
  // Tek zar teması: sert tık, ardından düzensiz iki küçük tıkırtı ve kasanın rezonansı.
  zar: { seconds: 0.26, variants: 5, peak: 0.8, draw(s) {
    const click = (at: number, level: number) => {
      s.burst(at, { low: 1800, high: 7000, gain: 2.6 * level, decay: 0.0022 })
      s.ring(at, [[s.near(2650, 0.08), 0.7, 0.011], [s.near(4300, 0.08), 0.35, 0.006], [s.near(6100, 0.08), 0.18, 0.004]], level)
    }
    click(0, 1)
    click(s.near(0.021, 0.35), 0.42)
    click(s.near(0.052, 0.3), 0.22)
    s.ring(0.0008, wood(s.near(340, 0.07), 0.034), 0.3)
  } },
  // Tok pul: kısa ve pes, tepesi yumuşak.
  pul: { seconds: 0.24, variants: 4, peak: 0.7, draw(s) {
    s.burst(0, { low: 300, high: 1900, gain: 1.6, decay: 0.006 })
    s.ring(0, wood(s.near(245, 0.05), 0.04), 0.7)
    s.ring(0, [[s.near(690, 0.06), 0.5, 0.02], [s.near(1130, 0.06), 0.25, 0.011]])
  } },
  // Pulun pula çarpması: iki keskin vuruş, ikincisi daha sert.
  kir: { seconds: 0.34, variants: 3, peak: 0.95, draw(s) {
    const strike = (at: number, level: number, hz: number) => {
      s.burst(at, { low: 900, high: 5200, gain: 2.4 * level, decay: 0.004 })
      s.ring(at, [[s.near(hz, 0.04), 0.8, 0.02], [s.near(hz * 1.9, 0.05), 0.5, 0.012], [s.near(hz * 3.1, 0.05), 0.3, 0.007]], level)
    }
    strike(0, 0.6, 1450)
    strike(s.near(0.072, 0.08), 1, 1180)
    s.ring(0.073, wood(s.near(270, 0.05), 0.04), 0.4)
  } },
  // Keçeli cebe kayan pul: yumuşak sürtünme ve hafif oturuş.
  cep: { seconds: 0.42, variants: 3, peak: 0.45, draw(s) {
    s.burst(0, { low: 350, high: 1300, gain: 3.4, decay: 0.05, attack: 0.045 })
    s.ring(0.085, wood(s.near(205, 0.05), 0.045), 0.35)
    s.ring(0.088, [[s.near(1150, 0.05), 0.07, 0.016]])
  } },
  // Sıra: tek yumuşak pirinç dokunuş.
  sira: { seconds: 1.1, variants: 1, peak: 0.32, draw(s) {
    s.burst(0, { low: 1500, high: 5000, gain: 0.25, decay: 0.003 })
    s.ring(0, brass(698, 0.2))
  } },
  // Kabul: yükselen iki kuru ahşap tık.
  kabul: { seconds: 0.3, variants: 1, peak: 0.42, draw(s) {
    for (const [at, hz] of [[0, 520], [0.085, 780]] as const) {
      s.burst(at, { low: 500, high: 2500, gain: 0.5, decay: 0.003 })
      s.ring(at, [[hz, 1, 0.026], [hz * 2.7, 0.25, 0.012]])
    }
  } },
  // Eşleşme: soru ve yanıt gibi iki tel çifti.
  eslesme: { seconds: 1.5, variants: 1, peak: 0.55, draw(s) {
    s.pluck(0, 293.7, 0.8, 0.9)
    s.pluck(0.1, 440, 0.8, 0.9)
    s.pluck(0.34, 392, 0.8, 0.9)
    s.pluck(0.44, 587.3, 1, 1)
  } },
  // Kazanma: yükselen teller ve üstüne pirinç parıltısı.
  kazanma: { seconds: 2.4, variants: 1, peak: 0.65, draw(s) {
    for (const [i, hz] of [293.7, 370, 440, 587.3, 740].entries()) s.pluck(i * 0.12, hz, 0.8, 1.4, 0.4)
    s.ring(0.6, brass(1174.7, 0.42), 0.3)
    s.ring(0.72, brass(1480, 0.36), 0.2)
  } },
  // Kayıp: alçalan üç pes tel, parıltısız.
  kayip: { seconds: 1.8, variants: 1, peak: 0.5, draw(s) {
    for (const [i, hz] of [220, 174.6, 146.8].entries()) s.pluck(i * 0.26, hz, 0.9, 1.1, 0.75)
  } },
  // Ortam: uzak ve pes oda uğultusu, başı sonuna eklenir.
  ortam: { seconds: 8, variants: 1, peak: 0.3, draw(s) {
    s.burst(0, { low: 60, high: 320, gain: 1, decay: 1e6 })
  } },
  // İkram: porselen tabağın masaya değmesi ve kaşığın tıngırtısı.
  ikram: { seconds: 0.6, variants: 3, peak: 0.5, draw(s) {
    s.burst(0, { low: 1200, high: 6000, gain: 1.2, decay: 0.003 })
    s.ring(0, [[s.near(1860, 0.03), 0.8, 0.05], [s.near(3120, 0.03), 0.5, 0.034], [s.near(5240, 0.03), 0.25, 0.02]])
    s.ring(0, wood(s.near(230, 0.05), 0.04), 0.5)
    for (const [at, level] of [[0.06, 0.34], [0.11, 0.2], [0.145, 0.12]] as const) s.ring(s.near(at, 0.1), [[s.near(4150, 0.03), 0.8, 0.045], [s.near(6900, 0.03), 0.3, 0.02]], level)
  } },
  // Altın: birbirine değen üç para.
  altin: { seconds: 0.7, variants: 3, peak: 0.42, draw(s) {
    for (const [at, level] of [[0, 1], [0.055, 0.7], [0.12, 0.5]] as const) {
      const hz = s.near(2950, 0.09)
      s.burst(at, { low: 3000, high: 9000, gain: 0.5 * level, decay: 0.002 })
      s.ring(at, [[hz, 0.7, 0.075], [hz * 1.52, 0.5, 0.05], [hz * 2.27, 0.3, 0.03]], level)
    }
  } },
  // Puan: yükselen iki küçük çınlama.
  puan: { seconds: 0.6, variants: 1, peak: 0.34, draw(s) {
    s.ring(0, [[880, 0.8, 0.06], [2640, 0.2, 0.025]])
    s.ring(0.075, [[1318.5, 1, 0.09], [3955.5, 0.2, 0.03]])
  } },
  // Balon: su yüzüne çıkan baloncuğun yükselen tok "blop"u.
  balon: { seconds: 0.16, variants: 3, peak: 0.5, draw(s) {
    const hz = s.near(540, 0.08)
    s.glide(0, hz, hz * 2.8, 1, 0.058, 0.014)
    s.glide(0.046, hz * 2.2, hz * 4, 0.2, 0.028, 0.009)
  } },
  // Sandık: sıklaşan ahşap takırtı, 0,7. saniyede kilit ve kapak, ardından içinden taşan ışığın yükselen çıngırtısı.
  sandik: { seconds: 2.6, variants: 1, peak: 0.6, draw(s) {
    for (const [i, at] of [0, 0.13, 0.245, 0.345, 0.43, 0.505, 0.57].entries()) {
      const level = 0.6 + 0.08 * i
      s.burst(at, { low: 300, high: 2600, gain: level, decay: 0.006 })
      s.ring(at, wood(s.near(210, 0.08), 0.026), 0.55 * level)
    }
    s.burst(0.7, { low: 900, high: 7000, gain: 0.9, decay: 0.008 })
    s.ring(0.7, wood(128, 0.09), 1)
    s.ring(0.71, brass(690, 0.12), 0.35)
    s.burst(0.72, { low: 500, high: 5200, gain: 0.32, decay: 0.3, attack: 0.09 })
    for (const [i, hz] of [587.3, 740, 880, 1174.7, 1480, 1760, 2349.3].entries()) s.ring(0.8 + i * 0.075, brass(hz, 0.34), 0.3 - 0.02 * i)
  } },
}

/** Sesi istenen örnekleme hızında üretir. Baş ve son sıfırdır, çıt duyulmaz. */
export function synthesize(name: SoundName, variant: number, rate: number): Float32Array<ArrayBuffer> {
  const { seconds, peak, draw } = recipes[name]
  const sketch = new Sketch(rate, seconds, seeded(soundNames.indexOf(name) * 1000 + variant + 1))
  draw(sketch)
  const { data } = sketch
  const fade = Math.round(rate * (name === 'ortam' ? 1 : 0.02))
  if (name === 'ortam') {
    // Son saniye başa eşit güçle bindirilir, döngü dikişsiz döner.
    const looped = data.slice(0, data.length - fade)
    for (let i = 0; i < fade; i++) {
      const t = i / fade * Math.PI / 2
      looped[i] = data[i]! * Math.sin(t) + data[data.length - fade + i]! * Math.cos(t)
    }
    return scale(looped, peak)
  }
  for (let i = 0; i < fade; i++) data[data.length - 1 - i]! *= i / fade
  return scale(data, peak)
}

function scale(data: Float32Array<ArrayBuffer>, peak: number) {
  const top = data.reduce((max, value) => Math.max(max, Math.abs(value)), 0)
  return data.map(value => value * peak / top)
}

import type { Notice } from './notice'
import { livePolicy } from './policy'

/** Bildirim kanalı. `up` abonelik kurulunca, `down` kopunca çağrılır. Dönen işlev bağlantıyı kapatır. */
export type Connect = (on: { up: () => void; down: () => void; notice: (notice: Notice) => void }) => () => void

/** `weak`: yanıt gecikti veya tek istek kayboldu, oyun sürer. `lost`: üst üste yanıt yok, yeniden bağlanılıyor. */
export type Health = 'ok' | 'weak' | 'lost'

export type FeedOptions<Answer> = {
  /** Günceli oturumla korunan uçtan çeker. Ağ veya sunucu yanıt vermediyse null döner. */
  readonly load: () => Promise<Answer | null>
  /** Yanıtı ekrana işler. `resumed`: yanıt, ekran gizliyken olanları da taşır, onlar oynatılmaz. */
  readonly apply: (answer: Answer, resumed: boolean) => void
  /** Bildirim ekranın bildiğinden yeniyse true. Yinelenen ve geciken bildirim sorgu açmaz. */
  readonly isNews: (notice: Notice) => boolean
  /** Yalnız değişince çağrılır. İlk başarılı yanıtta `ok` olur. */
  readonly onHealth: (health: Health) => void
  /** Yoksa temel mod: yalnız düzenli sorgu. */
  readonly connect: Connect | null
  readonly everyMs: number | null
  readonly browser?: Browser
}

export type Feed = {
  /** Önce kanala abone olur, hemen ardından günceli çeker. Kanal açılınca bir kez daha çeker. */
  subscribe: () => void
  unsubscribe: () => void
  /** Bekleyen sorguyu öne alır. Aynı anda tek istek yürür, sürerken gelen istek bitince bir kez tekrarlanır. */
  resync: () => void
  /** Kanal yokken iki sorgu arası. Null ise yalnız olaylar ve `expect` sorgu açar. */
  setPace: (everyMs: number | null) => void
  /** Bilinen bir an: süre sonu veya yenileme zamanı. Sorgu en geç o anda yapılır. */
  expect: (inMs: number | null) => void
}

/** Tarayıcıya bağlı işler. Testte zaman gibi bunlar da elle verilir. */
export type Browser = {
  hidden: () => boolean
  listen: (on: { shown: () => void; hidden: () => void; focused: () => void; online: () => void; offline: () => void }) => () => void
  random: () => number
}

/** Süre sonu, sunucunun saatinde de geçmiş olsun. */
const DUE_MARGIN_MS = 250
/** Görünme ve odak olayları birlikte gelir, ikincisi yeni sorgu açmaz. */
const FOCUS_GAP_MS = 1_000

export function createFeed<Answer>({ load, apply, isNews, onHealth, connect, everyMs, browser = realBrowser }: FeedOptions<Answer>): Feed {
  let active = false
  let loading = false
  let again = false
  let away = false
  let connected = false
  let failures = 0
  let lastDone = 0
  let due: number | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let release: (() => void)[] = []
  let health: Health | null = null

  function report(next: Health) {
    if (next === health) return
    health = next
    onHealth(next)
  }

  const jittered = (ms: number) => ms * (1 + (2 * browser.random() - 1) * livePolicy.jitter)

  function schedule() {
    clearTimeout(timer)
    if (!active || loading || browser.hidden()) return
    let wait = everyMs === null ? null : jittered(connected ? Math.max(everyMs, livePolicy.checkMs) : everyMs)
    if (due !== null) wait = Math.min(wait ?? Infinity, Math.max(0, due + DUE_MARGIN_MS - Date.now()))
    if (failures > 0) wait = jittered(Math.min(livePolicy.maxRetryMs, livePolicy.retryMs * 2 ** (failures - 1)))
    if (wait !== null) timer = setTimeout(pull, wait)
  }

  async function pull() {
    clearTimeout(timer)
    if (!active || browser.hidden()) return
    if (loading) {
      again = true
      return
    }
    loading = true
    due = null
    const slow = setTimeout(() => { if (active && health !== 'lost') report('weak') }, livePolicy.slowMs)
    const answer = await load().catch(() => null)
    clearTimeout(slow)
    loading = false
    lastDone = Date.now()
    if (!active) return
    // Yanıt gelirken ekran gizlendiyse atılır, dönünce yenisi çekilir.
    if (browser.hidden()) {
      again = false
      return
    }
    if (answer === null) {
      failures++
      // Tek kayıp istek kopma sayılmaz.
      if (health !== 'lost') report(failures > 1 ? 'lost' : 'weak')
    } else {
      failures = 0
      const resumed = away
      away = false
      report('ok')
      apply(answer, resumed)
    }
    const repeat = again && answer !== null
    again = false
    if (repeat) void pull()
    else schedule()
  }

  const retryNow = () => {
    failures = 0
    void pull()
  }

  return {
    subscribe() {
      if (active) return
      active = true
      away = browser.hidden()
      release = [browser.listen({
        shown: retryNow,
        hidden: () => {
          away = true
          clearTimeout(timer)
        },
        focused: () => { if (!loading && Date.now() - lastDone > FOCUS_GAP_MS) void pull() },
        online: retryNow,
        offline: () => report('lost'),
      })]
      if (connect) {
        release.push(connect({
          up: () => {
            connected = true
            // Abone olmadan önceki değişiklik kaçmış olabilir.
            void pull()
          },
          down: () => {
            if (!connected) return
            connected = false
            schedule()
          },
          notice: notice => { if (isNews(notice)) void pull() },
        }))
      }
      void pull()
    },
    unsubscribe() {
      active = false
      connected = false
      clearTimeout(timer)
      for (const stop of release.splice(0)) stop()
    },
    resync: () => void pull(),
    setPace(next) {
      if (next === everyMs) return
      everyMs = next
      if (failures === 0) schedule()
    },
    expect(inMs) {
      due = inMs === null ? null : Date.now() + inMs
      if (failures === 0) schedule()
    },
  }
}

const realBrowser: Browser = {
  hidden: () => document.hidden,
  random: Math.random,
  listen({ shown, hidden, focused, online, offline }) {
    const controller = new AbortController()
    const { signal } = controller
    document.addEventListener('visibilitychange', () => (document.hidden ? hidden() : shown()), { signal })
    // Geri tuşuyla bellekten dönen sayfada zamanlayıcılar ve istekler yarım kalmıştır.
    window.addEventListener('pageshow', event => { if (event.persisted) shown() }, { signal })
    window.addEventListener('focus', focused, { signal })
    window.addEventListener('online', online, { signal })
    window.addEventListener('offline', offline, { signal })
    return () => controller.abort()
  },
}

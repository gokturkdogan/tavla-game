import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFeed, type Browser, type Connect, type Health } from '@/live/feed'
import type { Notice } from '@/live/notice'
import { livePolicy } from '@/live/policy'

type Listeners = Parameters<Browser['listen']>[0]
type Channel = Parameters<Connect>[0]

/** Tarayıcı, sunucu ve kanal elle yönetilir. `answer` çağrılana kadar istek yoldadır. */
function setup({ channel = false, everyMs = 2_000, random = 0.5 }: { channel?: boolean; everyMs?: number | null; random?: number } = {}) {
  let hidden = false
  let page!: Listeners
  let on: Channel | null = null
  let closed = 0
  let known = 0
  const waiting: ((value: number | null) => void)[] = []
  const applied: [number, boolean][] = []
  const health: Health[] = []
  const load = vi.fn(() => new Promise<number | null>(resolve => { waiting.push(resolve) }))
  const feed = createFeed<number>({
    load,
    apply: (revision, resumed) => {
      known = revision
      applied.push([revision, resumed])
    },
    isNews: notice => notice.type === 'match' && notice.revision > known,
    onHealth: next => { health.push(next) },
    connect: channel ? given => {
      on = given
      return () => { closed++ }
    } : null,
    everyMs,
    browser: { hidden: () => hidden, random: () => random, listen: given => { page = given; return () => { closed++ } } },
  })
  return {
    feed, load, applied, health,
    get page() { return page },
    get channel() { return on! },
    get closed() { return closed },
    async answer(value: number | null) {
      waiting.shift()!(value)
      await vi.advanceTimersByTimeAsync(0)
    },
    hide() {
      hidden = true
      page.hidden()
    },
    show() {
      hidden = false
      page.shown()
    },
  }
}
const news = (revision: number): Notice => ({ type: 'match', id: 'm', revision })
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms)

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('temel mod', () => {
  it('açılışta günceli çeker, sonra aralıkla sorar', async () => {
    const at = setup()
    at.feed.subscribe()
    expect(at.load).toHaveBeenCalledTimes(1)
    await at.answer(1)
    await pass(1_999)
    expect(at.load).toHaveBeenCalledTimes(1)
    await pass(1)
    expect(at.load).toHaveBeenCalledTimes(2)
    expect(at.applied).toEqual([[1, false]])
  })

  it('sapma, bekleyen ekranı 1,5 ile 2,5 saniye arasında tutar', async () => {
    for (const [random, ms] of [[0, 1_500], [1, 2_500]] as const) {
      const at = setup({ everyMs: livePolicy.fastMs, random })
      at.feed.subscribe()
      await at.answer(1)
      await pass(ms - 1)
      expect(at.load).toHaveBeenCalledTimes(1)
      await pass(1)
      expect(at.load).toHaveBeenCalledTimes(2)
      at.feed.unsubscribe()
    }
  })

  it('aynı anda tek istek yürütür, sürerken gelen istekleri bir kez tekrarlar', async () => {
    const at = setup()
    at.feed.subscribe()
    at.feed.resync()
    at.feed.resync()
    at.page.focused()
    await pass(10_000)
    expect(at.load).toHaveBeenCalledTimes(1)
    await at.answer(1)
    expect(at.load).toHaveBeenCalledTimes(2)
    await at.answer(1)
    expect(at.load).toHaveBeenCalledTimes(2)
  })

  it('gizliyken durur, dönünce tek sorguyla geçmişi oynatılmaz diye işaretler', async () => {
    const at = setup()
    at.feed.subscribe()
    await at.answer(1)
    at.hide()
    await pass(600_000)
    expect(at.load).toHaveBeenCalledTimes(1)
    at.show()
    at.page.focused()
    expect(at.load).toHaveBeenCalledTimes(2)
    await at.answer(7)
    expect(at.applied).toEqual([[1, false], [7, true]])
    await pass(2_000)
    await at.answer(8)
    expect(at.applied.at(-1)).toEqual([8, false])
  })

  it('gizlenince yoldaki yanıtı atar, dönünce yenisini çeker', async () => {
    const at = setup()
    at.feed.subscribe()
    at.hide()
    await at.answer(3)
    expect(at.applied).toEqual([])
    at.show()
    await at.answer(4)
    expect(at.applied).toEqual([[4, true]])
  })

  it('tek kayıp yalnız zayıf bağlantıdır, kopunca bekleme katlanır, ilk yanıtla düzelir', async () => {
    const at = setup()
    at.feed.subscribe()
    await at.answer(null)
    expect(at.health).toEqual(['weak'])
    for (const wait of [1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000]) {
      const calls = at.load.mock.calls.length
      await pass(wait - 1)
      expect(at.load).toHaveBeenCalledTimes(calls)
      await pass(1)
      expect(at.load).toHaveBeenCalledTimes(calls + 1)
      await at.answer(null)
    }
    expect(at.health).toEqual(['weak', 'lost'])
    at.page.online()
    await at.answer(5)
    expect(at.health).toEqual(['weak', 'lost', 'ok'])
    await pass(2_000)
    expect(at.load).toHaveBeenCalledTimes(10)
  })

  it('atan yükleyici de kayıp yanıttır, akış durmaz', async () => {
    const at = setup()
    at.load.mockRejectedValueOnce(new Error('ağ'))
    at.feed.subscribe()
    await pass(1_000)
    expect(at.load).toHaveBeenCalledTimes(2)
  })

  it('tarayıcı çevrimdışı deyince hemen kopuk sayar', () => {
    const at = setup()
    at.feed.subscribe()
    at.page.offline()
    expect(at.health).toEqual(['lost'])
  })

  it('geciken yanıt bağlantıyı zayıf gösterir, gelince düzelir, kopuk ekranı zayıfa çevirmez', async () => {
    const at = setup()
    at.feed.subscribe()
    await at.answer(1)
    await pass(2_000)
    await pass(livePolicy.slowMs - 1)
    expect(at.health).toEqual(['ok'])
    await pass(1)
    expect(at.health).toEqual(['ok', 'weak'])
    await at.answer(1)
    expect(at.health).toEqual(['ok', 'weak', 'ok'])
    at.page.offline()
    await pass(2_000 + livePolicy.slowMs)
    expect(at.health.at(-1)).toBe('lost')
  })

  it('süre sonunda aralığı beklemeden sorar, aralık yoksa yalnız o an sorar', async () => {
    const at = setup({ everyMs: null })
    at.feed.subscribe()
    await at.answer(1)
    at.feed.expect(5_000)
    await pass(5_249)
    expect(at.load).toHaveBeenCalledTimes(1)
    await pass(1)
    expect(at.load).toHaveBeenCalledTimes(2)
    await at.answer(1)
    await pass(600_000)
    expect(at.load).toHaveBeenCalledTimes(2)
  })

  it('bırakılan akış yoldaki yanıtı işlemez ve yeniden sormaz', async () => {
    const at = setup()
    at.feed.subscribe()
    at.feed.unsubscribe()
    await at.answer(1)
    await pass(60_000)
    expect(at.applied).toEqual([])
    expect(at.load).toHaveBeenCalledTimes(1)
    expect(at.closed).toBe(1)
  })
})

describe('bildirim kanalı', () => {
  it('önce abone olur, kanal açılınca bir kez daha çeker, sonra sık sormaz', async () => {
    const at = setup({ channel: true })
    at.feed.subscribe()
    expect(at.channel).toBeTruthy()
    at.channel.up()
    await at.answer(1)
    expect(at.load).toHaveBeenCalledTimes(2)
    await at.answer(1)
    await pass(livePolicy.checkMs - 1)
    expect(at.load).toHaveBeenCalledTimes(2)
    // Son bildirim kaybolsa da seyrek denetim günceli getirir.
    await pass(1)
    expect(at.load).toHaveBeenCalledTimes(3)
    await at.answer(2)
    expect(at.applied.at(-1)).toEqual([2, false])
  })

  it('yeni sürüm hemen çekilir, yinelenen ve geciken bildirim sorgu açmaz', async () => {
    const at = setup({ channel: true })
    at.feed.subscribe()
    at.channel.up()
    await at.answer(4)
    await at.answer(4)
    at.channel.notice(news(5))
    expect(at.load).toHaveBeenCalledTimes(3)
    await at.answer(5)
    at.channel.notice(news(5))
    at.channel.notice(news(3))
    expect(at.load).toHaveBeenCalledTimes(3)
  })

  it('istek sürerken gelen bildirim kaybolmaz', async () => {
    const at = setup({ channel: true, everyMs: null })
    at.feed.subscribe()
    at.channel.notice(news(9))
    await at.answer(8)
    expect(at.load).toHaveBeenCalledTimes(2)
    await at.answer(9)
    expect(at.applied.map(([revision]) => revision)).toEqual([8, 9])
  })

  it('kanal kopunca temel moda döner, açılınca yine seyrekleşir', async () => {
    const at = setup({ channel: true })
    at.feed.subscribe()
    await at.answer(1)
    at.channel.up()
    await at.answer(1)
    at.channel.down()
    await pass(2_000)
    expect(at.load).toHaveBeenCalledTimes(3)
    await at.answer(1)
    at.channel.up()
    await at.answer(1)
    await pass(10_000)
    expect(at.load).toHaveBeenCalledTimes(4)
  })

  it('hiç açılmayan kanal temel modu bozmaz', async () => {
    const at = setup({ channel: true })
    at.feed.subscribe()
    await at.answer(1)
    at.channel.down()
    await pass(2_000)
    expect(at.load).toHaveBeenCalledTimes(2)
  })

  it('gizliyken gelen bildirim sorgu açmaz, bırakınca kanal kapanır', async () => {
    const at = setup({ channel: true })
    at.feed.subscribe()
    await at.answer(1)
    at.hide()
    at.channel.notice(news(2))
    expect(at.load).toHaveBeenCalledTimes(1)
    at.feed.unsubscribe()
    expect(at.closed).toBe(2)
  })
})

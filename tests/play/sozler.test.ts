import { describe, expect, it } from 'vitest'
import { soz } from '@/i18n/messages/soz'
import { alreadyHeard, hearSays, saidCount } from '@/play/hearing'
import type { Say } from '@/play/match-view'
import { emojiIds, isEmojiId, isSayId, phraseIds, SAY_FRESH_MS, sayIds } from '@/says'

const say = (seat: Say['seat'], no: number, ageMs = 0, id: Say['say'] = 'selam'): Say => ({ seat, say: id, no, ageMs })

describe('hazır sözler', () => {
  it('kimlikler tekildir, sözlerin ve ifadelerin iki dilde de farklı karşılığı vardır', () => {
    expect(new Set(sayIds).size).toBe(phraseIds.length + emojiIds.length)
    for (const catalog of [soz.tr, soz.ru]) expect(new Set(sayIds.map(id => catalog[id])).size).toBe(sayIds.length)
  })

  it('katalogda olmayanı söz saymaz', () => {
    expect(sayIds.every(isSayId)).toBe(true)
    for (const value of ['Selam!', 'toString', '', null, 3, ['selam']]) expect(isSayId(value), String(value)).toBe(false)
    expect([isEmojiId('ates'), isEmojiId('selam')]).toEqual([true, false])
  })
})

describe('duyulan sözler', () => {
  it('ekran açılırken bilinenler konuşmaz, sayıya girer', () => {
    const heard = alreadyHeard([say('A', 3), say('B', 2)])
    expect([heard.A!.fresh, heard.B!.fresh, saidCount(heard), saidCount({})]).toEqual([false, false, 5, 0])
  })

  it('yeni söz konuşur, öteki koltuğunki yerinde kalır', () => {
    const before = alreadyHeard([say('A', 3)])
    const heard = hearSays(before, [say('A', 3), say('B', 1, 0, 'ates')])
    expect(heard).toEqual({ A: before.A, B: { ...say('B', 1, 0, 'ates'), fresh: true } })
  })

  it('geciken yanıttaki eski söz yenisinin yerine geçmez, yenilik yoksa nesne değişmez', () => {
    const heard = hearSays({}, [say('A', 4)])
    expect(hearSays(heard, [say('A', 4, 900)])).toBe(heard)
    expect(hearSays(heard, [say('A', 3, 0, 'ates')])).toBe(heard)
    expect(hearSays(heard, [])).toBe(heard)
  })

  it('çok geç gelen söz sayılır ama balon açmaz', () => {
    const heard = hearSays({}, [say('A', 1, SAY_FRESH_MS), say('B', 1, SAY_FRESH_MS + 1)])
    expect([heard.A!.fresh, heard.B!.fresh, saidCount(heard)]).toEqual([true, false, 2])
  })
})

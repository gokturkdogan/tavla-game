import { describe, expect, it } from 'vitest'
import { parseNotice } from '@/live/notice'

describe('bildirim okuma', () => {
  it('nesneyi ve JSON dizesini okur, fazla alanı atar', () => {
    expect(parseNotice({ type: 'match', id: 'a', revision: 3, board: [1] })).toEqual({ type: 'match', id: 'a', revision: 3 })
    expect(parseNotice('{"type":"rematch","id":"a"}')).toEqual({ type: 'rematch', id: 'a' })
    expect(parseNotice({ type: 'say', id: 'a', say: 'selam' })).toEqual({ type: 'say', id: 'a' })
    expect(parseNotice({ type: 'place', userId: 'x' })).toEqual({ type: 'place' })
    expect(parseNotice({ type: 'friend', userId: 'x' })).toEqual({ type: 'friend' })
  })

  it('tanımadığını atar', () => {
    for (const value of [null, undefined, 4, '', '{', '[]', [], {}, { type: 'match', id: 'a' }, { type: 'match', id: 'a', revision: '3' }, { type: 'match', id: 'a', revision: 1.5 }, { type: 'match', revision: 3 }, { type: 'rematch' }, { type: 'say' }, { type: 'baska', id: 'a' }]) {
      expect(parseNotice(value), JSON.stringify(value)).toBeNull()
    }
  })
})

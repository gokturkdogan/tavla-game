import { expect, it } from 'vitest'
import { appendPage } from '@/play/history'
import type { MatchHistory, PastMatch } from '@/play/match-view'

const match = (id: string) => ({ id }) as PastMatch
const page = (ids: string[], next: string | null, played = ids.length): MatchHistory => ({ matches: ids.map(match), next, played, won: 1 })

it('sayfaları sırayla birleştirir, yinelenen maç tek satır kalır, toplamlar son yanıttandır', () => {
  const first = appendPage(null, page(['a', 'b'], 'b', 3))
  const both = appendPage(first, page(['b', 'c'], null, 4))
  expect(both.matches.map(({ id }) => id)).toEqual(['a', 'b', 'c'])
  expect(both).toMatchObject({ next: null, played: 4 })
  // Aynı yanıt iki kez işlenirse liste değişmez.
  expect(appendPage(both, page(['b', 'c'], null, 4))).toEqual(both)
})

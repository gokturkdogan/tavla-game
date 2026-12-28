import type { MatchHistory } from './match-view'

/** Sonraki sayfayı ekler. Aynı maç iki kez gelirse tek satır kalır, toplamlar hep son yanıttandır. */
export function appendPage(history: MatchHistory | null, page: MatchHistory): MatchHistory {
  if (!history) return page
  const known = new Set(history.matches.map(({ id }) => id))
  return { ...page, matches: [...history.matches, ...page.matches.filter(({ id }) => !known.has(id))] }
}

import { playSteps, type Board, type Color, type Dice, type Die, type Step } from '@/game'

// Onaylanmamış turun yerel taslağı. Zar, pas ve sonuç buraya girmez, yalnız motorun izin verdiği adımlar birikir.

export type Turn = { readonly board: Board; readonly player: Color; readonly dice: Dice }
export type From = Step['from']
export type To = Step['to']

/** Tek pulun seçilen hedefe giden yolu. Birden çok zar kullanabilir. */
export type Route = { readonly steps: readonly Step[]; readonly hits: boolean }
/** `routes` birden çoksa sonuçları farklıdır ve seçimi oyuncu yapar. */
export type Target = { readonly to: To; readonly hits: boolean; readonly routes: readonly Route[] }

export type Draft = {
  /** Her öğe tek dokunuşla oynanan yoldur, geri al bunları birer birer siler. */
  readonly moves: readonly (readonly Step[])[]
  readonly selected: From | null
  readonly die: Die | null
  readonly choice: Target | null
}
export const emptyDraft: Draft = { moves: [], selected: null, die: null, choice: null }

export type DraftView = {
  /** Turun başından taslağın son haline tüm ara tahtalar. */
  readonly path: readonly Board[]
  readonly remaining: readonly Die[]
  readonly sources: readonly From[]
  readonly selected: From | null
  readonly targets: readonly Target[]
  /** Başka zorunlu adım kalmadı, tur onaylanabilir. */
  readonly complete: boolean
}

export type DraftEvent =
  /** Kendi barı, kendi cebi veya hane. Oynanamayan yer için null. */
  | { readonly type: 'tap'; readonly at: From | To | null }
  /** Sürükleme başladı, pul elde. */
  | { readonly type: 'lift'; readonly from: From }
  | { readonly type: 'move'; readonly from: From; readonly to: To | null }
  | { readonly type: 'choose'; readonly route: Route }
  | { readonly type: 'die'; readonly die: Die }
  | { readonly type: 'undo' | 'cancel' }

function play(turn: Turn, steps: readonly Step[]) {
  const played = playSteps(turn.board, turn.player, turn.dice, steps)
  if (!played.ok) throw new Error('Taslakta yasal olmayan adım var.')
  return played.draft
}

const opponentBar = (board: Board, player: Color) => board.bar[player === 'A' ? 'B' : 'A']

function targetsFrom(turn: Turn, prior: readonly Step[], from: From, die: Die | null): Target[] {
  const found = new Map<To, Map<string, Route>>()
  const start = opponentBar(play(turn, prior).board, turn.player)
  const walk = (steps: readonly Step[], at: From) => {
    for (const step of play(turn, [...prior, ...steps]).next) {
      if (step.from !== at || (steps.length === 0 && die !== null && step.die !== die)) continue
      const route = [...steps, step]
      const after = play(turn, [...prior, ...route])
      const routes = found.get(step.to) ?? new Map<string, Route>()
      const shortest = Math.min(...[...routes.values()].map(known => known.steps.length))
      // Aynı yere aynı sonuçla giden zar sıraları tek yoldur. Toplamada kısa yol varken uzunu sorulmaz.
      const outcome = JSON.stringify([after.board, [...after.remaining].sort()])
      if (route.length < shortest) routes.clear()
      if (route.length <= shortest && !routes.has(outcome)) {
        routes.set(outcome, { steps: route, hits: opponentBar(after.board, turn.player) > start })
      }
      found.set(step.to, routes)
      if (step.to !== 'off') walk(route, step.to)
    }
  }
  walk([], from)
  return [...found].map(([to, routes]) => {
    const list = [...routes.values()]
    return { to, hits: list.some(route => route.hits), routes: list }
  })
}

export function viewDraft(turn: Turn, draft: Draft): DraftView {
  const steps = draft.moves.flat()
  const path = Array.from({ length: steps.length + 1 }, (_, count) => play(turn, steps.slice(0, count)).board)
  const { next, remaining } = play(turn, steps)
  const usable = next.filter(step => draft.die === null || step.die === draft.die)
  const sources = [...new Set(usable.map(step => step.from))]
  // Barda pul varken başka seçenek yoktur, kırık pul kendiliğinden seçilir.
  const selected = draft.selected ?? (sources[0] === 'bar' ? 'bar' : null)
  return {
    path, remaining, sources, selected, complete: next.length === 0,
    targets: selected === null ? [] : targetsFrom(turn, steps, selected, draft.die),
  }
}

const commit = (draft: Draft, route: Route): Draft => ({ ...emptyDraft, moves: [...draft.moves, route.steps] })

function goTo(draft: Draft, selected: From, target: Target): Draft {
  return target.routes.length === 1 ? commit(draft, target.routes[0]!) : { ...draft, selected, choice: target }
}

export function reduceDraft(turn: Turn, draft: Draft, event: DraftEvent): Draft {
  const idle: Draft = { ...draft, selected: null, choice: null }
  switch (event.type) {
    case 'undo':
      return { ...emptyDraft, moves: draft.moves.slice(0, -1) }
    case 'cancel':
      return idle
    case 'choose':
      return draft.choice?.routes.includes(event.route) ? commit(draft, event.route) : idle
    case 'die': {
      const next = { ...idle, die: draft.die === event.die ? null : event.die }
      return viewDraft(turn, next).sources.length > 0 ? next : draft
    }
    case 'lift':
      return viewDraft(turn, idle).sources.includes(event.from) ? { ...idle, selected: event.from } : idle
    case 'move': {
      const target = viewDraft(turn, { ...idle, selected: event.from }).targets.find(({ to }) => to === event.to)
      return target ? goTo(draft, event.from, target) : idle
    }
    case 'tap': {
      // Açık soru varken masaya dokunmak yalnız soruyu kapatır.
      if (draft.choice) return idle
      const { selected, targets, sources } = viewDraft(turn, draft)
      const target = targets.find(({ to }) => to === event.at)
      if (selected !== null && target) return goTo(draft, selected, target)
      const source = sources.find(from => from === event.at)
      return source === undefined || source === draft.selected ? idle : { ...draft, selected: source }
    }
  }
}

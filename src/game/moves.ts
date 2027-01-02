import {
  applyStep, BAR, canBearOff, countAt, farthest, opponent, relative,
  type Board, type Color, type Dice, type Die, type Step,
} from './board'

/** Çift zar dört ayrı kullanım verir. */
export const usesOf = ([first, second]: Dice): readonly Die[] =>
  first === second ? [first, first, first, first] : [first, second]

function without(remaining: readonly Die[], die: Die): readonly Die[] {
  const index = remaining.indexOf(die)
  return remaining.filter((_, i) => i !== index)
}

function stepFrom(board: Board, color: Color, distance: number, die: Die): Step | null {
  const from = distance === BAR ? 'bar' : relative(color, distance)
  const target = distance - die
  if (target > 0) {
    const to = relative(color, target)
    return countAt(board, opponent(color), to) > 1 ? null : { from, to, die }
  }
  // Tam sayı her zaman toplar, büyük zar yalnız daha uzakta pul yoksa.
  const exactOrFarthest = target === 0 || farthest(board, color) === distance
  return canBearOff(board, color) && exactOrFarthest ? { from, to: 'off', die } : null
}

/** Tur zorunluluklarına bakmadan, tek başına oynanabilen adımlar. Barda pul varken yalnız giriş. */
function candidates(board: Board, color: Color, remaining: readonly Die[]): Step[] {
  const dice = [...new Set(remaining)]
  const steps: Step[] = []
  for (let distance = farthest(board, color); distance > 0; distance--) {
    if (distance !== BAR && countAt(board, color, relative(color, distance)) === 0) continue
    for (const die of dice) {
      const step = stepFrom(board, color, distance, die)
      if (step) steps.push(step)
    }
    if (distance === BAR) break
  }
  return steps
}

/** Bu konumdan en çok kaç zar daha kullanılabileceği. */
function longest(board: Board, color: Color, remaining: readonly Die[]): number {
  let most = 0
  for (const step of candidates(board, color, remaining)) {
    most = Math.max(most, 1 + longest(applyStep(board, color, step), color, without(remaining, step.die)))
    if (most === remaining.length) break
  }
  return most
}

/**
 * Tam yasal bir turun devamı olabilen adımlar. Boşsa tur bitmiştir, ilk adımda boşsa pas gerekir.
 * En çok zar kullanımı zorunludur, yalnız biri oynanabiliyorsa büyük zar seçilir.
 */
export function nextSteps(board: Board, color: Color, remaining: readonly Die[]): Step[] {
  const options = candidates(board, color, remaining).map(step => ({
    step,
    uses: 1 + longest(applyStep(board, color, step), color, without(remaining, step.die)),
  }))
  const most = Math.max(0, ...options.map(option => option.uses))
  const steps = options.filter(option => option.uses === most).map(option => option.step)
  if (most !== 1) return steps
  const highest = Math.max(...steps.map(step => step.die))
  return steps.filter(step => step.die === highest)
}

/** Tüm tam yasal turlar. Çift zarda liste büyür, arayüz ve doğrulama için `playSteps` yeterlidir. */
export function legalTurns(board: Board, color: Color, dice: Dice): Step[][] {
  const extend = (current: Board, remaining: readonly Die[]): Step[][] => {
    const steps = nextSteps(current, color, remaining)
    if (steps.length === 0) return [[]]
    return steps.flatMap(step =>
      extend(applyStep(current, color, step), without(remaining, step.die)).map(rest => [step, ...rest]))
  }
  return extend(board, usesOf(dice)).filter(turn => turn.length > 0)
}

export type Outcome = { readonly steps: readonly Step[]; readonly board: Board }

/** Ulaşılabilen her son tahta için tek bir tam yasal tur. Aynı yere çıkan sıralar bir kez sayılır, çift zarda da küçük kalır. */
export function distinctTurns(board: Board, color: Color, dice: Dice): Outcome[] {
  let reached: (Outcome & { readonly remaining: readonly Die[] })[] = [{ steps: [], board, remaining: usesOf(dice) }]
  for (;;) {
    const further = new Map<string, (typeof reached)[number]>()
    for (const turn of reached) {
      for (const step of nextSteps(turn.board, color, turn.remaining)) {
        const after = applyStep(turn.board, color, step)
        const remaining = without(turn.remaining, step.die)
        const key = [after.points, after.bar.A, after.bar.B, remaining].join()
        if (!further.has(key)) further.set(key, { steps: [...turn.steps, step], board: after, remaining })
      }
    }
    // En çok zar zorunlu olduğundan bütün turlar aynı adımda biter.
    if (further.size === 0) return reached.filter(turn => turn.steps.length > 0)
    reached = [...further.values()]
  }
}

/** Yarım veya tam tur: varılan tahta, kalan zarlar ve oynanabilecek adımlar. `next` boşsa tur tamdır. */
export type Draft = { readonly board: Board; readonly remaining: readonly Die[]; readonly next: readonly Step[] }
export type DraftResult = { ok: true; draft: Draft } | { ok: false; error: { code: 'illegalStep'; index: number } }

const sameStep = (a: Step, b: Step) => a.from === b.from && a.to === b.to && a.die === b.die

/** Tarayıcıdaki taslak ile sunucudaki son karar aynı bu işlevden geçer. */
export function playSteps(board: Board, color: Color, dice: Dice, steps: readonly Step[]): DraftResult {
  let remaining = usesOf(dice)
  let next = nextSteps(board, color, remaining)
  for (const [index, wanted] of steps.entries()) {
    const step = next.find(option => sameStep(option, wanted))
    if (!step) return { ok: false, error: { code: 'illegalStep', index } }
    board = applyStep(board, color, step)
    remaining = without(remaining, step.die)
    next = nextSteps(board, color, remaining)
  }
  return { ok: true, draft: { board, remaining, next } }
}

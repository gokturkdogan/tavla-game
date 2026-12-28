import { colors, countAt, relative, type Board, type Color } from '@/game'

// Three içermeyen yerleşim. Birim bir hane genişliğidir. x sağa, y yukarı, z bakana doğru artar.
// Orijin orta köprünün ortası ve keçenin yüzeyidir.

export const CHECKER = { radius: 0.46, height: 0.24 } as const
export const TABLE = {
  /** Kanadın köprüye yakın iç kenarı, dış iç kenarı ve derinliğinin yarısı. */
  wingStart: 0.58,
  wingEnd: 6.68,
  halfDepth: 5.8,
  trayStart: 7.02,
  trayEnd: 8.12,
  rim: 0.4,
  rimTop: 0.4,
  bottom: -0.42,
  /** Kakmanın üst yüzü, pullar buna oturur. */
  inlay: 0.03,
  pointLength: 4.75,
} as const
/** Köprüdeki pul menteşe levhasının üstünde durur. */
export const BRIDGE_TOP = TABLE.rimTop + 0.022
export const outer = {
  left: -TABLE.wingEnd - TABLE.rim,
  right: TABLE.trayEnd + TABLE.rim,
  depth: TABLE.halfDepth + TABLE.rim,
} as const

const PER_ROW = 5
const STEP = 0.94
const EDGE = 0.04
/** Cepte yan duran pulların aralığı, tek tek sayılabilsinler diye kalınlıktan biraz fazla. */
const UPRIGHT_STEP = 0.3

/** 1–24 arası yer. 1 her zaman bakanın yakın sağında, toplama cebinin yanındadır. */
export type Slot = number
/** Oyuncu yönünü eşleyen tek işlev. Kamera ve tahta durumu iki oyuncu için de aynı kalır. */
export const slotOf = (viewer: Color, point: number): Slot => relative(viewer, point)

/** Yerin orta x değeri ve hangi kenarda durduğu: 1 bakana yakın, -1 uzak. */
export function slotAxis(slot: Slot): { x: number; side: 1 | -1 } {
  const column = slot <= 12 ? 12 - slot : slot - 13
  const start = TABLE.wingStart + 0.05
  return { x: column < 6 ? -start - (5.5 - column) : start + column - 5.5, side: slot <= 12 ? 1 : -1 }
}

/** Seçilebilen fiziksel yer: hane numarası, bir rengin barı veya cebi. */
export type Spot = number | `bar${Color}` | `off${Color}`

/** `y` pulun değdiği yüzeydir. `upright` cepte yan duran puldur. */
export type Placement = { x: number; y: number; z: number; upright: boolean; spot: Spot }
/** Beşten büyük yığının sayısı, `y` en üstteki pulun yüzeyi. */
export type Badge = { x: number; y: number; z: number; count: number }
export type Placements = { checkers: Record<Color, Placement[]>; badges: Badge[] }

/** Beşerli katlar halinde yatay yığın. */
function stack(spot: Spot, count: number, at: (index: number) => { x: number; z: number }, floor: number): Placement[] {
  return Array.from({ length: count }, (_, i) => ({
    spot, ...at(i % PER_ROW), y: floor + Math.floor(i / PER_ROW) * CHECKER.height, upright: false,
  }))
}

export function placeCheckers(board: Board, viewer: Color): Placements {
  const checkers: Placements['checkers'] = { A: [], B: [] }
  const badges: Badge[] = []
  const add = (color: Color, placed: Placement[]) => {
    checkers[color].push(...placed)
    const last = placed.at(-1)
    if (last && placed.length > PER_ROW) {
      badges.push({ x: last.x, y: last.y + (last.upright ? 2 * CHECKER.radius : CHECKER.height), z: last.z, count: placed.length })
    }
  }

  for (const color of colors) {
    for (let point = 1; point <= 24; point++) {
      const { x, side } = slotAxis(slotOf(viewer, point))
      const first = TABLE.halfDepth - EDGE - CHECKER.radius
      add(color, stack(point, countAt(board, color, point), i => ({ x, z: side * (first - i * STEP) }), TABLE.inlay))
    }
    // Bakanın kırıkları ve topladıkları yakın yarıda, rakibinkiler uzak yarıda durur.
    const side = color === viewer ? 1 : -1
    add(color, stack(`bar${color}`, board.bar[color], i => ({ x: 0, z: side * (0.8 + i * STEP) }), BRIDGE_TOP))
    add(color, Array.from({ length: board.off[color] }, (_, i) => ({
      x: (TABLE.trayStart + TABLE.trayEnd) / 2,
      y: 0,
      z: side * (TABLE.halfDepth - EDGE - CHECKER.height / 2 - i * UPRIGHT_STEP),
      upright: true,
      spot: `off${color}` as const,
    })))
  }
  return { checkers, badges }
}

/** Bir pul daha gelse nereye oturacağı. Rakibin tek pulu varsa onun yeri. */
export function landing(board: Board, viewer: Color, color: Color, spot: Spot): Placement {
  const point = typeof spot === 'number' ? spot : null
  const next: Board = {
    points: board.points.map((count, i) => (i + 1 === point ? countAt(board, color, point) * (color === 'A' ? 1 : -1) + (color === 'A' ? 1 : -1) : count)),
    bar: { ...board.bar, ...(spot === `bar${color}` && { [color]: board.bar[color] + 1 }) },
    off: { ...board.off, ...(spot === `off${color}` && { [color]: board.off[color] + 1 }) },
  }
  return placeCheckers(next, viewer).checkers[color].findLast(placement => placement.spot === spot)!
}

/** Boş yerin dokunulacak orta noktası. */
export function spotCenter(viewer: Color, spot: Spot): { x: number; y: number; z: number } {
  if (typeof spot === 'number') {
    const { x, side } = slotAxis(slotOf(viewer, spot))
    return { x, y: 0, z: side * 3.6 }
  }
  const side = spot.endsWith(viewer) ? 1 : -1
  return spot.startsWith('bar')
    ? { x: 0, y: TABLE.rimTop, z: side * 2.7 }
    : { x: (TABLE.trayStart + TABLE.trayEnd) / 2, y: 0, z: side * 3 }
}

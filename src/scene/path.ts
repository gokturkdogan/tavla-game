import type { Board } from '@/game'

const key = (board: Board) => JSON.stringify([board.points, board.bar.A, board.bar.B, board.off.A, board.off.B])

/**
 * Ekrandaki son tahtadan yeni yolun sonuna hangi ara tahtalarla gidileceği.
 * İleri oynanan adımlar yeni yoldan, geri alınanlar eski yoldan tersine izlenir.
 */
export function boardsBetween(shown: readonly Board[], next: readonly Board[]): readonly Board[] {
  const current = key(shown.at(-1)!)
  const goal = key(next.at(-1)!)
  if (current === goal) return []
  const forward = next.findLastIndex(board => key(board) === current)
  if (forward >= 0) return next.slice(forward + 1)
  const back = shown.findIndex(board => key(board) === goal)
  return back >= 0 ? shown.slice(back, -1).reverse() : next.slice(-1)
}

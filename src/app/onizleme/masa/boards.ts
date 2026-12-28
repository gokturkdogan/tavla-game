import { initialBoard, type Board } from '@/game'

/** `points` 1. haneden başlar, artı A, eksi B. */
const board = (points: Record<number, number>, bar: [number, number], off: [number, number]): Board => ({
  points: Array.from({ length: 24 }, (_, i) => points[i + 1] ?? 0),
  bar: { A: bar[0], B: bar[1] },
  off: { A: off[0], B: off[1] },
})

export const previewBoards: Record<string, { name: string; board: Board }> = {
  acilis: { name: 'Açılış', board: initialBoard },
  kirik: { name: 'Kırık', board: board({ 24: 1, 13: 4, 8: 3, 6: 5, 1: -2, 12: -5, 17: -3, 19: -4 }, [2, 1], [0, 0]) },
  toplama: { name: 'Toplama', board: board({ 6: 2, 5: 3, 3: 2, 1: 1, 19: -4, 21: -2, 24: -3 }, [0, 0], [7, 6]) },
  yigin: { name: '15 yığın', board: board({ 1: 15, 24: -15 }, [0, 0], [0, 0]) },
  karma: { name: 'Dolu bar', board: board({ 12: 8, 13: -9 }, [7, 6], [0, 0]) },
}

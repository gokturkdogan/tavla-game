import { initialState, parseState, type Dice, type GameState } from '@/game'
import { previewBoards } from '../masa/boards'

/** `points` 1. haneden başlar, artı A, eksi B. */
const at = (points: Record<number, number>, bar: [number, number], off: [number, number]): GameState => ({
  phase: 'roll', player: 'A',
  board: {
    points: Array.from({ length: 24 }, (_, i) => points[i + 1] ?? 0),
    bar: { A: bar[0], B: bar[1] },
    off: { A: off[0], B: off[1] },
  },
})

/** Elin ortasından başlayan yerel denemeler. Sıra beyazdadır. */
const scenes: Record<string, GameState> = {
  acilis: initialState,
  kirik: { phase: 'roll', player: 'A', board: previewBoards.kirik!.board },
  toplama: { phase: 'roll', player: 'A', board: previewBoards.toplama!.board },
  // Beyazın barda pulu var, siyahın evi altı hanede de kapalı.
  kapali: at({ 24: -2, 23: -2, 22: -2, 21: -2, 20: -2, 19: -2, 12: -3, 6: 5, 8: 4, 13: 5 }, [1, 0], [0, 0]),
  // 3 ve 1 ile aynı haneye biri kırarak, biri boş geçerek iki yoldan gidilir.
  ikiyol: at({ 13: 2, 10: -1, 6: 5, 8: 4, 4: 4, 19: -5, 17: -5, 24: -4 }, [0, 0], [0, 0]),
  // Beyaz bir turda bitirir, siyah hiç toplamamıştır.
  son: at({ 2: 1, 1: 1, 19: -8, 18: -7 }, [0, 0], [13, 0]),
}

export function sceneState(name: string): GameState {
  const state = scenes[name] ?? initialState
  // Önizleme tahtaları da oyunun kendi doğrulamasından geçer.
  if (state !== initialState && !parseState({ v: 1, ...state })) throw new Error(`Bozuk önizleme sahnesi: ${name}`)
  return state
}

/** `31,66` gibi sıradaki zarlar. Geçersiz parçalar atlanır. */
export const scriptedDice = (text: string): Dice[] =>
  text.split(',').filter(part => /^[1-6]{2}$/.test(part)).map(part => [Number(part[0]), Number(part[1])] as unknown as Dice)

import type { Dice } from '@/game'
import type { DiceSetId } from '@/shop'
import { DiceLayer } from './dice'
import { diceSets } from './dice-sets'
import { dieLook } from './die-look'
import { createStage, STAGE_X, type Show } from './shop-stage'
import { TrailLayer } from './trails'

/** Gösterilen sonuçlar. Yalnız vitrindir, maçın zarını her zaman sunucu atar. */
const shown: readonly Dice[] = [[6, 5], [3, 3], [6, 6], [4, 1], [5, 5], [2, 6]]
const view = { eye: { x: 3.4, y: 6.6, z: 8.8 }, target: { x: STAGE_X, y: 0.55, z: 0 } }

/** Mağazadaki canlı atış: masadaki zar ve iz. Açık taraf solda, koyu taraf sağda durur. */
export function createDiceShow(canvas: HTMLCanvasElement, id: DiceSetId): Show | null {
  return createStage(canvas, view, ({ scene, anisotropy, glow }) => {
    const skins = { A: dieLook('A', id, anisotropy), B: dieLook('B', id, anisotropy) }
    const trails = new TrailLayer(scene, glow)
    for (const side of ['A', 'B'] as const) trails.wear(side, diceSets[id].trail)
    const dice = new DiceLayer(scene, skins, () => {}, trails)
    let turn = 0
    return {
      play() {
        dice.throw({ id: turn, dice: shown[turn % shown.length]!, colors: ['A', 'B'] }, performance.now(), 'uc')
        turn += 1
      },
      update(now, camera) {
        dice.update(now)
        trails.update(now, camera)
        return dice.rolling || trails.moving
      },
      owned: [skins.A, skins.B, trails],
    }
  })
}

import { InstancedMesh, Scene } from 'three'
import { expect, test } from 'vitest'
import { initialBoard, playSteps, type Board, type Color, type Dice, type GameState, type Step } from '@/game'
import { previewBoards } from '@/app/onizleme/masa/boards'
import { CheckerLayer } from '@/scene/checker-layer'
import type { Contact } from '@/scene/contact'
import { DiceLayer, dieGeometry } from '@/scene/dice'
import { placeCheckers } from '@/scene/layout'
import { contactSound, cueOf } from '@/ui/match/cues'

const play = (board: Board, player: Color, dice: Dice, steps: Step[]) => {
  const played = playSteps(board, player, dice, steps)
  if (!played.ok) throw new Error('yasal olmayan deneme')
  return played.draft.board
}
/** Geçişi verilen karelerle oynatır ve temasları toplar. */
function contactsOf(from: Board, to: Board, mode: 'uc' | 'koy' | 'kur', frames: number[]) {
  const heard: (Contact & { now: number })[] = []
  let now = 0
  const mesh = (count: number) => new InstancedMesh(undefined, undefined, count)
  const pulls = new CheckerLayer({ A: mesh(15), B: mesh(15) }, mesh(30), contact => heard.push({ ...contact, now }))
  pulls.show(placeCheckers(from, 'A'), 0, 'kur')
  pulls.show(placeCheckers(to, 'A'), 0, mode)
  for (now of frames) pulls.update(now)
  return heard
}
const smooth = Array.from({ length: 80 }, (_, i) => i * 16)
const moved = play(initialBoard, 'A', [3, 1], [{ from: 8, to: 5, die: 3 }])

test('pul indiği anda tek temas verir, aynı tahta yeniden gelince ses çıkmaz', () => {
  const [contact, ...rest] = contactsOf(initialBoard, moved, 'uc', smooth)
  expect(rest).toEqual([])
  expect(contact).toMatchObject({ kind: 'checker' })
  expect(contact!.now).toBeGreaterThanOrEqual(160)
  expect(contact!.now).toBeLessThanOrEqual(300)
  expect(contactsOf(moved, moved, 'uc', smooth)).toEqual([])
  expect(contactsOf(initialBoard, moved, 'kur', smooth)).toEqual([])
})

test('kırma ve toplama kendi temasını verir, kırılan pul bara ayrıca konar', () => {
  const blot: Board = { ...initialBoard, points: initialBoard.points.map((count, i) => (i === 4 ? -1 : i === 0 ? -1 : count)) }
  const hit = play(blot, 'A', [3, 1], [{ from: 8, to: 5, die: 3 }])
  expect(contactsOf(blot, hit, 'uc', smooth).map(({ kind }) => kind)).toEqual(['hit', 'checker'])
  expect(contactsOf(blot, hit, 'koy', []).map(({ kind }) => kind)).toEqual(['hit'])
  const { board } = previewBoards.toplama!
  const off = play(board, 'A', [6, 5], [{ from: 6, to: 'off', die: 6 }])
  expect(contactsOf(board, off, 'uc', smooth).map(({ kind }) => kind)).toEqual(['tray'])
})

test('arka plandan geç dönülünce kaçan temas bildirilmez', () => {
  expect(contactsOf(initialBoard, moved, 'uc', [0, 5000])).toEqual([])
})

function rollContacts(mode: 'uc' | 'koy' | 'kur', frames: number[]) {
  const heard: (Contact & { now: number })[] = []
  let now = 0
  const geometry = dieGeometry('#fff', '#000')
  const look = { geometry, material: undefined as never }
  const dice = new DiceLayer(new Scene(), { A: look, B: look }, contact => heard.push({ ...contact, now }))
  dice.throw({ id: 1, dice: [3, 5], colors: ['A', 'A'] }, 0, mode)
  for (now of frames) dice.update(now)
  return heard
}

test('iki zar dörder kez, düzensiz aralıkla ve giderek hafif çarpar', () => {
  const heard = rollContacts('uc', smooth)
  expect(heard).toHaveLength(8)
  const times = heard.map(({ now }) => now)
  const gaps = times.slice(1).map((time, i) => time - times[i]!)
  expect(new Set(gaps).size).toBeGreaterThanOrEqual(5)
  expect(heard[0]!.strength).toBe(1)
  expect(heard.at(-1)!.strength).toBeLessThan(0.2)
  expect(rollContacts('uc', [0, 9000])).toEqual([])
  // Zayıf telefonda kareler seyrekleşince ses kesilmez, aynı karede yığılmaz.
  const sparse = rollContacts('uc', [0, 300, 600, 900, 1200])
  expect(sparse.length).toBeGreaterThanOrEqual(5)
  expect(Math.max(...[300, 600, 900, 1200].map(at => sparse.filter(({ now }) => now === at).length))).toBeLessThanOrEqual(2)
  expect(rollContacts('koy', [0]).map(({ delay }) => delay)).toEqual([0, 90])
  expect(rollContacts('kur', [0])).toEqual([])
})

test('duyurular durumdan türer ve yinelenen durumda aynı anahtarı taşır', () => {
  const board = initialBoard
  const roll = { id: 4, dice: [3, 5] as const, colors: ['A', 'A'] as const }
  const waiting: GameState = { phase: 'roll', board, player: 'B' }
  expect(cueOf(waiting, roll, ['B'])).toEqual({ key: 'sira 4 B', sound: 'sira' })
  expect(cueOf({ ...waiting }, { ...roll }, ['B'])).toEqual(cueOf(waiting, roll, ['B']))
  expect(cueOf(waiting, roll, ['A'])).toBeNull()
  expect(cueOf({ phase: 'move', board, player: 'A', dice: [3, 5] }, roll, ['A'])).toBeNull()
  expect(cueOf({ phase: 'move', board, player: 'A', dice: [6, 5] }, { ...roll, colors: ['A', 'B'] }, ['A'])?.sound).toBe('sira')
  const over: GameState = { phase: 'over', board, result: { winner: 'A', kind: 'normal', points: 1 } }
  // Rakip teslim olunca durum ilerlemez, yine de sıra değil sonuç duyulur.
  expect(cueOf(waiting, roll, ['B'], 'B')).toEqual({ key: 'son 4', sound: 'kazanma' })
  expect([cueOf(over, roll, ['A'])?.sound, cueOf(over, roll, ['B'])?.sound, cueOf(over, roll, ['A', 'B'])?.sound]).toEqual(['kazanma', 'kayip', 'kazanma'])
  expect(contactSound).toEqual({ die: 'zar', checker: 'pul', hit: 'kir', tray: 'cep', treat: 'ikram', coin: 'altin', gain: 'puan' })
})

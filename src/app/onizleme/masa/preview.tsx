'use client'

import { useMemo, useState } from 'react'
import type { Color } from '@/game'
import type { Treat } from '@/play/match-view'
import type { Gain } from '@/play/rewards'
import type { View } from '@/scene/camera'
import type { Roll } from '@/scene/dice'
import type { TableScene } from '@/scene/table-scene'
import type { BoardSetId, Sets } from '@/shop'
import { TableCanvas } from '@/ui/table-canvas'
import { previewBoards } from './boards'
import styles from './page.module.css'

declare global {
  interface Window {
    /** Yalnız önizlemede, E2E ölçümü için. */
    masa?: TableScene | null
  }
}
const publish = (scene: TableScene | null) => { window.masa = scene }

/** İki oyuncuya sırayla gelen sekiz yer, sonuncular nargile. Dokuzuncu ve sonrası en eskinin yerine gelir. */
const allTreats = (['cay', 'baklava', 'kahve', 'karpuz', 'semaver', 'limonata', 'nargile-elma', 'nargile-uzum', 'kunefe', 'ayran', 'nargile-nane', 'midye'] as const)
  .map((item, i): Treat => ({ seat: i % 2 ? 'B' : 'A', slot: [0, 0, 1, 1, 2, 2, 3, 3, 0, 0, 3, 1][i]!, item, gift: false, no: i + 1 }))
const gain = (kind: Gain['kind'], player: Color, points: number, point: number | null = null, gold = 0): Gain => ({ kind, player, points, point, gold, count: 1 })
const prizes: Record<string, readonly Gain[]> = {
  'Çift zar': [gain('cift', 'A', 5)],
  'Kapı ve kırma': [gain('kirma', 'A', 8, 5), gain('kapi', 'A', 3, 5), gain('kapi', 'A', 3, 6)],
  'Pul toplama': [gain('ilkPul', 'A', 12), gain('pul', 'A', 6)],
  'Rakip': [gain('kapi', 'B', 3, 18), gain('cift', 'B', 5)],
  'Galibiyet': [gain('galibiyet', 'A', 80, null, 100)],
}

type Settings = { scene: string; viewer: Color; view: View }

export function TablePreview({ initial, bare, served, worn, rivalBoard }: { initial: Settings; bare: boolean; served: number; worn: Sets; rivalBoard: BoardSetId | null }) {
  const [settings, setSettings] = useState(initial)
  const [open, setOpen] = useState(true)
  const [roll, setRoll] = useState<Roll | null>(null)
  const [count, setCount] = useState(served)
  const treats = useMemo(() => allTreats.slice(0, count).filter(({ seat, slot, no }) => !allTreats.slice(no, count).some(later => later.seat === seat && later.slot === slot)), [count])
  const { board } = previewBoards[settings.scene] ?? previewBoards.acilis!
  const sets = useMemo(() => ({ A: worn, B: { ...worn, board: rivalBoard } }), [worn, rivalBoard])
  const path = useMemo(() => [board], [board])
  const button = (label: string, pressed: boolean, change: Partial<Settings>) => (
    <button key={label} type="button" aria-pressed={pressed} onClick={() => setSettings({ ...settings, ...change })}>{label}</button>
  )
  return (
    <main className={bare ? styles.bare : styles.stage}>
      {open && <TableCanvas path={path} viewer={settings.viewer} view={settings.view} treats={treats} sets={sets} roll={roll} onScene={publish} />}
      {!bare && (
        <div className={styles.controls}>
          <div role="group" aria-label="Sahne">
            {Object.entries(previewBoards).map(([id, { name }]) => button(name, id === settings.scene, { scene: id }))}
          </div>
          <div role="group" aria-label="Görünüm">
            {(['A', 'B'] as const).map(viewer => button(`${viewer} oyuncusu`, viewer === settings.viewer, { viewer }))}
            {button('Dik bakış', settings.view === 'dik', { view: settings.view === 'dik' ? 'capraz' : 'dik' })}
            <button type="button" onClick={() => setRoll({ id: (roll?.id ?? 0) + 1, dice: [6, 5], colors: [settings.viewer, settings.viewer] })}>Zar at</button>
            <button type="button" onClick={() => setCount((count + 1) % (allTreats.length + 1))}>İkram</button>
            {Object.entries(prizes).map(([name, gains]) => <button key={name} type="button" onClick={() => window.masa?.reward(gains, settings.viewer)}>{name}</button>)}
            <button type="button" onClick={() => setOpen(!open)}>{open ? 'Masayı kapat' : 'Masayı aç'}</button>
          </div>
        </div>
      )}
    </main>
  )
}

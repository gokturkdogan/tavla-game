'use client'

import { useMemo, useState } from 'react'
import type { Color } from '@/game'
import type { View } from '@/scene/camera'
import type { TableScene } from '@/scene/table-scene'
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

type Settings = { scene: string; viewer: Color; view: View }

export function TablePreview({ initial, bare }: { initial: Settings; bare: boolean }) {
  const [settings, setSettings] = useState(initial)
  const [open, setOpen] = useState(true)
  const { board } = previewBoards[settings.scene] ?? previewBoards.acilis!
  const path = useMemo(() => [board], [board])
  const button = (label: string, pressed: boolean, change: Partial<Settings>) => (
    <button key={label} type="button" aria-pressed={pressed} onClick={() => setSettings({ ...settings, ...change })}>{label}</button>
  )
  return (
    <main className={bare ? styles.bare : styles.stage}>
      {open && <TableCanvas path={path} viewer={settings.viewer} view={settings.view} onScene={publish} />}
      {!bare && (
        <div className={styles.controls}>
          <div role="group" aria-label="Sahne">
            {Object.entries(previewBoards).map(([id, { name }]) => button(name, id === settings.scene, { scene: id }))}
          </div>
          <div role="group" aria-label="Görünüm">
            {(['A', 'B'] as const).map(viewer => button(`${viewer} oyuncusu`, viewer === settings.viewer, { viewer }))}
            {button('Dik bakış', settings.view === 'dik', { view: settings.view === 'dik' ? 'capraz' : 'dik' })}
            <button type="button" onClick={() => setOpen(!open)}>{open ? 'Masayı kapat' : 'Masayı aç'}</button>
          </div>
        </div>
      )}
    </main>
  )
}

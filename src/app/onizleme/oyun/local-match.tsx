'use client'

import { useState } from 'react'
import { colors, type Color, type Dice, type GameState } from '@/game'
import type { TableScene } from '@/scene/table-scene'
import type { Players } from '@/ui/match/match-intro'
import { MatchTable } from '@/ui/match/match-table'
import { turnOwner, useLocalMatch } from '@/ui/practice/use-local-match'
import { SettingsMenu } from '@/ui/settings/settings-menu'
import styles from './page.module.css'

type Seat = Color | 'sira'
type Props = { start: GameState; script: readonly Dice[]; delay: number; initialSeat: Seat; players?: Players; announce?: boolean }

const publish = (scene: TableScene | null) => { window.masa = scene }
const seats: Record<Seat, string> = { A: 'Beyaz', B: 'Siyah', sira: 'Sıradaki' }

/** `players` verilirse maç oyuncuların tanıtılmasıyla başlar, `announce` bunu kapatır. */
export function LocalMatch({ start, script, delay, initialSeat, players, announce = players !== undefined }: Props) {
  const match = useLocalMatch(start, script, delay)
  const [seat, setSeat] = useState(initialSeat)
  const [viewer, setViewer] = useState<Color>(initialSeat === 'B' ? 'B' : 'A')
  const owner = turnOwner(match.state)
  const wanted = seat === 'sira' ? owner ?? viewer : seat
  if (wanted !== viewer) setViewer(wanted)
  return (
    <MatchTable
      {...match}
      players={players}
      announce={announce}
      viewer={viewer}
      seats={colors}
      onScene={publish}
      menu={(
        <>
          {!players && <select className={styles.seat} aria-label="Bakış" value={seat} onChange={event => setSeat(event.target.value as Seat)}>
          {Object.entries(seats).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>}
          <SettingsMenu />
        </>
      )}
    />
  )
}

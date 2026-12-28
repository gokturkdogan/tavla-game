'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { countAt, opponent, pipCount, type Board, type Color, type GameState, type Step } from '@/game'
import { mac } from '@/i18n/messages/mac'
import { emptyDraft, reduceDraft, viewDraft, type Draft, type DraftEvent, type From, type To, type Turn } from '@/play/draft'
import type { Roll } from '@/scene/dice'
import type { Spot } from '@/scene/layout'
import type { MarkKind } from '@/scene/marks'
import type { TableScene } from '@/scene/table-scene'
import { Button } from '../button'
import { useText } from '../locale-provider'
import { TableCanvas } from '../table-canvas'
import { DiceTray } from './dice-tray'
import styles from './match-table.module.css'
import { MoveOptions } from './move-options'
import { spotOf } from './spots'
import { useTableInput } from './use-table-input'

type Props = {
  /** Kararı verilmiş durum. Yerel denemede motor, çevrimiçinde sunucu üretir. */
  state: GameState
  /** Durumu doğuran son atış. */
  roll: Roll | null
  notice: 'esit' | 'pas' | null
  viewer: Color
  /** Bu cihazdan oynanan renkler. */
  seats: readonly Color[]
  /** Zar istendi, sonucu henüz gelmedi. */
  waiting: boolean
  onRoll: () => void
  /** Yalnız tamamlanmış yasal turda çağrılır. */
  onSubmit: (steps: readonly Step[]) => void
  onRestart?: () => void
  /** Üst şeridin sağındaki denetimler. */
  menu?: ReactNode
  onScene?: (scene: TableScene | null) => void
}

/** Ana düğmenin işi değişince kısa süre kapalı kalır, çift dokunuş iki ayrı kararı vermesin. */
const GUARD_MS = 300
function useGuard(task: string): boolean {
  const [ready, setReady] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setReady(task), GUARD_MS)
    return () => clearTimeout(timer)
  }, [task])
  return ready === task
}

function PlayerTag({ color, board, active }: { color: Color; board: Board; active: boolean }) {
  const t = useText(mac)
  return (
    <div className={styles.player} data-sirada={active}>
      <span className={styles.disc} data-renk={color} aria-hidden="true" />
      <span>
        <strong>{t(`renk${color}`)}</strong>
        <small>{t('kalanYol', { sayi: pipCount(board, color) })}</small>
      </span>
    </div>
  )
}

const winText = { normal: 'kazancNormal', mars: 'kazancMars', katmerli: 'kazancKatmerli' } as const

/** Oynanan maç ekranı: masa, zarlar, taslak hamle ve onay. Zar, pas ve sonuç yalnız dışarıdan gelir. */
export function MatchTable({ state, roll, notice, viewer, seats, waiting, onRoll, onSubmit, onRestart, menu, onScene }: Props) {
  const t = useText(mac)
  const scene = useRef<TableScene | null>(null)
  const [restedRoll, setRestedRoll] = useState<number | null>(null)
  const [stored, setStored] = useState<{ roll: number; draft: Draft } | null>(null)
  const [pointed, setPointed] = useState<From | To | null>(null)

  const rolling = waiting || (roll !== null && roll.id !== restedRoll)
  const turn = useMemo((): Turn | null => (state.phase === 'move' ? state : null), [state])
  const draft = turn && stored && stored.roll === roll?.id ? stored.draft : emptyDraft
  const view = useMemo(() => turn && viewDraft(turn, draft), [turn, draft])
  const mayPlay = !rolling && turn !== null && seats.includes(turn.player)
  const player = mayPlay ? turn.player : null

  const dispatch = (event: DraftEvent) => {
    if (!mayPlay || !roll) return
    setPointed(null)
    setStored(now => ({ roll: roll.id, draft: reduceDraft(turn, now?.roll === roll.id ? now.draft : emptyDraft, event) }))
  }
  const { pointer, hover } = useTableInput({
    scene, player, dispatch, sources: view?.sources ?? [],
    targetsOf: from => (turn ? viewDraft(turn, { ...draft, selected: from, choice: null }).targets : []),
  })

  const path = useMemo(() => view?.path ?? [state.board], [view, state.board])
  const lit: Spot | null = player && pointed !== null ? spotOf(player, pointed) : hover
  const marks = useMemo(() => {
    const color = player ?? viewer
    if (!player || !view) return { player: color, hover: null, marks: { sources: [], selected: null, targets: [] } }
    const { selected, sources, targets } = view
    const board = view.path.at(-1)!
    const kind = (to: To): MarkKind => (to === 'off' ? 'off' : countAt(board, opponent(player), to) === 1 ? 'hit' : 'move')
    return {
      player: color,
      hover: lit,
      marks: {
        selected: selected === null ? null : spotOf(player, selected),
        sources: (selected === null ? sources : [selected]).map(from => spotOf(player, from)),
        targets: (draft.choice ? [draft.choice] : targets).map(({ to }) => ({ spot: spotOf(player, to), kind: kind(to) })),
      },
    }
  }, [player, viewer, view, draft.choice, lit])

  const connect = (table: TableScene | null) => {
    scene.current = table
    onScene?.(table)
  }

  const acting = state.phase === 'roll' || state.phase === 'move' ? state.player : null
  const mayRoll = !rolling && (state.phase === 'opening' || (state.phase === 'roll' && seats.includes(state.player)))
  const started = draft.moves.length > 0
  const task = rolling ? 'bekle' : `${state.phase} ${roll?.id ?? 0}`
  const ready = useGuard(task)

  const status = () => {
    if (rolling) return t('zarlarHavada')
    if (state.phase === 'over') return `${t(winText[state.result.kind])} · ${t('puan', { sayi: state.result.points })}`
    if (state.phase === 'opening') return t(notice === 'esit' ? 'esitAcilis' : 'acilis')
    if (state.phase === 'roll') return t(notice === 'pas' ? `pas${opponent(state.player)}` : `sira${state.player}`)
    if (!mayPlay || !view) return t(`sira${state.player}`)
    if (draft.choice) return t('nasilOynansin')
    if (view.complete) return t('turTamam')
    if (view.selected === 'bar') return t('onceKirik')
    return t(view.selected === null ? 'pulSec' : 'hedefSec')
  }

  // Oynanan zarlar bir sonraki atışa kadar kalır. Oynandıysa hakları bitmiş, pasta ve eşitlikte duruyor görünür.
  const remaining = view?.remaining ?? (notice && roll ? [...roll.dice, ...(roll.dice[0] === roll.dice[1] ? roll.dice : [])] : [])
  return (
    <main className={styles.match}>
      <TableCanvas
        path={path}
        viewer={viewer}
        marks={marks}
        roll={waiting ? { waiting: acting ? [acting, acting] : ['A', 'B'] } : roll}
        rested={!rolling}
        onRest={() => { if (roll) setRestedRoll(roll.id) }}
        pointer={pointer}
        onScene={connect}
      />
      <header className={styles.top}>
        <PlayerTag color={opponent(viewer)} board={path.at(-1)!} active={!rolling && acting === opponent(viewer)} />
        {menu}
      </header>
      <section className={styles.panel}>
        <div className={styles.row}>
          <PlayerTag color={viewer} board={path.at(-1)!} active={!rolling && acting === viewer} />
          <DiceTray
            roll={roll}
            rolling={rolling}
            remaining={remaining}
            chosen={draft.die}
            onChoose={mayPlay ? die => dispatch({ type: 'die', die }) : undefined}
          />
        </div>
        {state.phase === 'over' && !rolling && <h1 className={styles.result}>{t(`kazandi${state.result.winner}`)}</h1>}
        <p className={styles.status} role="status">
          {!rolling && roll && <span className={styles.spoken}>{t('zarSonucu', { ilk: roll.dice[0], ikinci: roll.dice[1] })}. </span>}
          {status()}
        </p>
        {player && view && !view.complete && (
          <MoveOptions player={player} view={view} choice={draft.choice} dispatch={dispatch} onPoint={setPointed} />
        )}
        <div className={styles.actions}>
          {turn && mayPlay && <Button tone="ikincil" disabled={!started} onClick={() => dispatch({ type: 'undo' })}>{t('geriAl')}</Button>}
          {turn && mayPlay && (
            <Button tone="ana" disabled={!ready || !view?.complete} onClick={() => onSubmit(draft.moves.flat())}>{t('hamleyiOnayla')}</Button>
          )}
          {(rolling || state.phase === 'opening' || state.phase === 'roll') && (
            <Button tone="ana" disabled={!ready || !mayRoll} onClick={onRoll}>{t('zarAt')}</Button>
          )}
          {state.phase === 'over' && !rolling && onRestart && (
            <Button tone="ana" disabled={!ready} onClick={onRestart}>{t('tekrarOyna')}</Button>
          )}
        </div>
      </section>
    </main>
  )
}

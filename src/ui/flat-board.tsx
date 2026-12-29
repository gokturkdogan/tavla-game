'use client'

import { useEffect, useEffectEvent, useState } from 'react'
import { colors, countAt, opponent, relative, type Board, type Color } from '@/game'
import { hata } from '@/i18n/messages/hata'
import { mac } from '@/i18n/messages/mac'
import { shopNames } from '@/i18n/shop-names'
import type { Treat } from '@/play/match-view'
import { boardsBetween } from '@/play/path'
import type { Contact } from '@/scene/contact'
import type { Spot } from '@/scene/layout'
import type { Marks } from '@/scene/marks'
import styles from './flat-board.module.css'
import { useLocale, useText } from './locale-provider'
import { Picture } from './picture'

type Props = {
  path: readonly Board[]
  instant: boolean
  viewer: Color
  marks: { readonly marks: Marks; readonly hover: Spot | null } | undefined
  treats: readonly Treat[]
  onTap: ((spot: Spot) => void) | undefined
  onArrive: (board: Board) => void
  onContact: (contact: Contact) => void
}

const STEP_MS = 380
/** Bundan çok pul üst üste sığmaz, adedi yazılır. */
const TALL = 5
/** Oturulan yerden görülen sıra: kendi evi sağ alttadır. Bar ve cepte üst yarı rakibindir. */
const rows = [
  [13, 14, 15, 16, 17, 18, 'bar', 19, 20, 21, 22, 23, 24, 'off'],
  [12, 11, 10, 9, 8, 7, 'bar', 6, 5, 4, 3, 2, 1, 'off'],
] as const

const total = (counts: Board['bar']) => counts.A + counts.B
const contactOf = (from: Board, to: Board): Contact['kind'] =>
  (total(to.bar) > total(from.bar) ? 'hit' : total(to.off) > total(from.off) ? 'tray' : 'checker')

function markOf({ sources, selected, targets }: Marks, spot: Spot) {
  if (selected === spot) return 'secili'
  const target = targets.find(target => target.spot === spot)
  if (target) return target.kind === 'move' ? 'git' : target.kind === 'hit' ? 'kir' : 'topla'
  return sources.includes(spot) ? 'kaynak' : undefined
}

/**
 * 3D açılamayan cihazın tahtası. Aynı yolu, işaretleri ve dokunuşu kullanır, kuralı ve akışı değiştirmez.
 * Klavye yolu masadaki gibi MoveOptions düğmeleridir, bu yüzden haneler sekme sırasına girmez.
 */
export function FlatBoard({ path, instant, viewer, marks, treats, onTap, onArrive, onContact }: Props) {
  const t = useText(mac)
  const errorText = useText(hata)
  const { locale } = useLocale()
  const [shown, setShown] = useState<readonly Board[]>(() => path.slice(-1))
  const board = shown.at(-1)!

  const play = useEffectEvent(() => {
    const calm = instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const steps = boardsBetween(shown, path).slice(calm ? -1 : 0)
    const timers = steps.map((next, i) => setTimeout(() => {
      // Geri almanın izleyeceği yol, son adımda tamamlanır.
      setShown(i === steps.length - 1 ? path : [next])
      if (!instant) onContact({ kind: contactOf(steps[i - 1] ?? board, next), strength: 0.5, x: 0 })
    }, i * STEP_MS))
    return [...timers, setTimeout(() => onArrive(path.at(-1)!), Math.max(0, steps.length - 1) * STEP_MS)]
  })
  useEffect(() => {
    const timers = play()
    return () => timers.forEach(clearTimeout)
  }, [path, viewer])

  const cell = (place: number | 'bar' | 'off', seat: Color) => {
    const spot: Spot = typeof place === 'number' ? relative(viewer, place) : `${place}${seat}`
    const color = typeof place === 'number' ? (colors.find(color => countAt(board, color, spot as number) > 0) ?? null) : seat
    const count = typeof place === 'number' ? (color ? countAt(board, color, spot as number) : 0) : board[place][seat]
    const mark = marks && markOf(marks.marks, spot)
    const name = typeof place !== 'number' ? t(`${place === 'bar' ? 'bar' : 'cep'}${seat}`, { adet: count })
      : color ? t(`hane${color}`, { hane: place, adet: count }) : t('haneBos', { hane: place })
    return (
      <button
        key={place}
        type="button"
        tabIndex={-1}
        className={styles.cell}
        aria-label={mark === 'kir' ? `${name}. ${t('kirar')}` : name}
        aria-disabled={!mark}
        aria-pressed={mark === 'secili' || undefined}
        data-yer={typeof place === 'number' ? 'hane' : place}
        data-isaret={mark}
        data-uzerinde={marks?.hover === spot || undefined}
        onClick={() => onTap?.(spot)}
      >
        {typeof place === 'number' && <small>{place}</small>}
        {Array.from({ length: place === 'off' ? count : Math.min(count, TALL) }, (_, i) => <i key={i} className={styles.checker} data-renk={color} />)}
        {(mark === 'git' || mark === 'kir') && <i className={styles.target} />}
        {(count > TALL || (place !== 'bar' && typeof place !== 'number' && count > 0)) && <b>{count}</b>}
      </button>
    )
  }

  /** İkramlar söyleyenin tarafında, tahtanın kenarında durur. */
  const served = (seat: Color) => {
    const own = treats.filter(treat => treat.seat === seat).sort((a, b) => a.slot - b.slot)
    return own.length > 0 && (
      <ul className={styles.treats}>
        {own.map(({ slot, item }) => <li key={slot}><Picture src={`/treats/${item}.webp`} alt={shopNames[locale][item]} width={40} height={40} /></li>)}
      </ul>
    )
  }

  return (
    <div className={styles.frame}>
      <p className={styles.note} role="status">{errorText('masaAcilmadi')}</p>
      {served(opponent(viewer))}
      <div className={styles.space}>
        <div className={styles.board} role="group" aria-label={t('masa')}>
          {rows.map((places, row) => places.map(place => cell(place, row === 0 ? opponent(viewer) : viewer)))}
        </div>
      </div>
      {served(viewer)}
    </div>
  )
}

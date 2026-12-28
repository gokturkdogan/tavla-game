'use client'

import type { Color, Die } from '@/game'
import { mac } from '@/i18n/messages/mac'
import type { Roll } from '@/scene/dice'
import { useText } from '../locale-provider'
import styles from './dice-tray.module.css'

const pips: Record<Die, readonly (readonly [number, number])[]> = {
  1: [[12, 12]],
  2: [[7, 7], [17, 17]],
  3: [[7, 7], [12, 12], [17, 17]],
  4: [[7, 7], [7, 17], [17, 7], [17, 17]],
  5: [[7, 7], [7, 17], [12, 12], [17, 7], [17, 17]],
  6: [[7, 6.5], [7, 12], [7, 17.5], [17, 6.5], [17, 12], [17, 17.5]],
}

export function DieFace({ value, color }: { value: Die | null; color: Color }) {
  return (
    <svg className={styles.face} data-renk={color} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="1" y="1" width="22" height="22" rx="5" />
      {value && pips[value].map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r="2.1" />)}
    </svg>
  )
}

type Props = {
  roll: Roll | null
  /** Zarlar durmadan sonuç yazılmaz. */
  rolling: boolean
  remaining: readonly Die[]
  chosen: Die | null
  /** Zar seçilebiliyorsa verilir. */
  onChoose?: (die: Die) => void
}

/** Gelen zarlar ve kalan kullanımları. Zara dokunmak yalnız o zarla oynanabilen pulları gösterir. */
export function DiceTray({ roll, rolling, remaining, chosen, onChoose }: Props) {
  const t = useText(mac)
  if (!roll && !rolling) return null
  const [first, second] = roll?.dice ?? [null, null]
  const pair = first === second
  return (
    <div className={styles.tray} role="group" aria-label={t('zarlar')}>
      {([0, 1] as const).map(index => {
        const color = roll?.colors[index] ?? 'A'
        const value = rolling ? null : roll!.dice[index]
        if (value === null) return <span key={index} className={styles.die}><DieFace value={null} color={color} /></span>
        // Çiftte dört hak iki zara ikişer dağılır ve soldan başlayarak harcanır.
        const total = pair ? 2 : 1
        const left = pair ? Math.max(0, Math.min(2, remaining.length - (index === 0 ? 2 : 0))) : remaining.filter(die => die === value).length
        return (
          <button
            key={index}
            type="button"
            className={styles.die}
            aria-label={t('zarHakki', { zar: value, sayi: left })}
            aria-pressed={chosen === value}
            data-bitti={left === 0}
            disabled={!onChoose || left === 0 || pair}
            onClick={() => onChoose?.(value)}
          >
            <DieFace value={value} color={color} />
            <span className={styles.uses} aria-hidden="true">
              {Array.from({ length: total }, (_, use) => <i key={use} data-harcandi={use >= left} />)}
            </span>
          </button>
        )
      })}
    </div>
  )
}

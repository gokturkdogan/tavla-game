import type { Pool } from '@/daily'
import { Coin } from '../coin'
import styles from './daily.module.css'

/** Serinin alevi. Sönükken bugünün sandığı henüz açılmamıştır. */
export const Flame = ({ lit }: { lit: boolean }) => (
  <svg className={styles.flame} data-yanik={lit} viewBox="0 0 24 24" aria-hidden="true">
    <path className={styles.outer} d="M12.6 1.2c.6 3.7-1.2 5.4-3 7.4C7.8 10.6 5.2 12.5 5.2 16a6.8 6.8 0 0 0 13.6 0c0-3-1.4-4.7-2.5-6.3-.3 1.3-.9 2.2-1.9 2.7.6-4.4-.4-8.4-1.8-11.2z" />
    <path className={styles.inner} d="M12.2 11.6c.2 2-.8 2.8-1.7 3.8-.7.8-1.3 1.6-1.3 2.8a2.9 2.9 0 0 0 5.8 0c0-1.7-.8-2.7-1.3-3.5-.2.7-.5 1-.9 1.2.2-1.6 0-3-.6-4.3z" />
  </svg>
)

/** Günün hediyesi: altın, süs yıldızı, zar ya da sandık. */
export function GiftIcon({ pool }: { pool: Pool | null }) {
  if (!pool) return <Coin />
  return (
    <svg className={styles.gift} viewBox="0 0 24 24" aria-hidden="true">
      {pool === 'sus' && (
        <>
          <path fill="#c58bf0" d="M11 2l2.3 6.7L20 11l-6.7 2.3L11 20l-2.3-6.7L2 11l6.7-2.3z" />
          <path fill="#f3dcff" d="M19 14.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" />
        </>
      )}
      {pool === 'takim' && (
        <>
          <rect x="3" y="3" width="18" height="18" rx="4.5" fill="#f4e9d1" />
          {[[8, 8], [16, 8], [12, 12], [8, 16], [16, 16]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.9" fill="#b3202a" />)}
        </>
      )}
      {pool === 'buyuk' && (
        <>
          <path fill="#5462d6" d="M2.5 11V9.5A5.5 5.5 0 0 1 8 4h8a5.5 5.5 0 0 1 5.5 5.5V11zM2.5 12.5h19V20h-19z" />
          <path fill="#ffd05a" d="M1.8 10.6h20.4v2.3H1.8zM5.3 4.7h2.2V20H5.3zM16.5 4.7h2.2V20h-2.2zM9.8 9.4h4.4V15H9.8z" />
          <circle cx="12" cy="12" r="1.3" fill="#24140e" />
        </>
      )}
    </svg>
  )
}

/** 3D açılamayan cihazda sahnenin yerini tutar. */
export const ChestPicture = ({ open }: { open: boolean }) => (
  <svg className={styles.picture} viewBox="0 0 160 100" aria-hidden="true">
    {open && <path fill="#ffd98a" opacity="0.35" d="M50 52L24 4h112l-26 48z" />}
    <g transform={open ? 'rotate(-14 42 52)' : undefined}>
      <path fill="#8a4f2c" d="M42 52V40a18 18 0 0 1 18-18h40a18 18 0 0 1 18 18v12z" />
      <path fill="#e6b450" d="M40 48h80v6H40zM54 23.5h8V52h-8zM98 23.5h8V52h-8z" />
    </g>
    <path fill="#a5683c" d="M42 54h76v34H42z" />
    <path fill="#e6b450" d="M40 53h80v5H40zM40 84h80v6H40zM54 54h8v34h-8zM98 54h8v34h-8zM72 51h16v17H72z" />
    <circle cx="80" cy="59" r="3" fill="#24140e" />
  </svg>
)

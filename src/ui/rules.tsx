'use client'

import { useRef, type ReactNode, type Ref } from 'react'
import type { Color } from '@/game'
import { kurallar } from '@/i18n/messages/kurallar'
import { matchPolicy } from '@/match-policy'
import { useText } from './locale-provider'
import { DieFace } from './match/dice-tray'
import styles from './rules.module.css'
import { Sheet } from './sheet'

// Çizimler masanın kendi renklerini, pul biçimini ve hedef işaretlerini kullanır. Boyutlar SVG birimidir.
const STEP = 20
const FLOOR = 74
const column = (point: number) => 10 + (6.5 - point) * STEP

function Checker({ x, y, color }: { x: number; y: number; color: Color }) {
  return (
    <g className={styles.checker} data-renk={color} transform={`translate(${x} ${y})`}>
      <circle r="8.4" />
      <circle r="5.2" />
    </g>
  )
}
/** Haneye alttan dizilen pullar. */
const Pile = ({ point, color, count }: { point: number; color: Color; count: number }) =>
  Array.from({ length: count }, (_, i) => <Checker key={i} x={column(point)} y={FLOOR - 9 - i * 14} color={color} />)

/** Masanın altı hanelik bölümü. 1. hane sağdadır. */
function Quarter({ tray = false, children }: { tray?: boolean; children: ReactNode }) {
  return (
    <svg className={styles.board} viewBox={`0 0 ${tray ? 164 : 140} 84`} aria-hidden="true">
      <rect className={styles.wood} width="100%" height="84" rx="7" />
      <rect className={styles.felt} x="8" y="8" width="124" height="68" rx="2" />
      {tray && <rect className={styles.felt} x="136" y="8" width="20" height="68" rx="2" />}
      {[1, 2, 3, 4, 5, 6].map(point => (
        <path key={point} className={point % 2 ? styles.light : styles.red} d={`M${column(point) - 9} ${FLOOR + 2}h18l-9 -48z`} />
      ))}
      {children}
    </svg>
  )
}

const Arrow = ({ d, tip }: { d: string; tip: string }) => (
  <g className={styles.arrow}>
    <path d={d} />
    <path d={tip} />
  </g>
)

/** Pullar üst sağdan sola, sonra alttan sağa döner. Ev sağ alttadır. */
function Way() {
  const across = (index: number) => 12 + index * 10.4 + (index > 5 ? 5 : 0)
  return (
    <svg className={styles.board} viewBox="0 0 150 84" aria-hidden="true">
      <rect className={styles.wood} width="150" height="84" rx="7" />
      <rect className={styles.felt} x="7" y="7" width="66" height="70" rx="2" />
      <rect className={styles.felt} x="77" y="7" width="66" height="70" rx="2" />
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i}>
          <path className={i % 2 ? styles.red : styles.light} d={`M${across(i) - 4.6} 8h9.2l-4.6 22z`} />
          <path className={i % 2 ? styles.light : styles.red} d={`M${across(i) - 4.6} 76h9.2l-4.6 -22z`} />
        </g>
      ))}
      <rect className={styles.home} x="78.5" y="50" width="63" height="25.5" rx="3" />
      <g transform="translate(136.4 16) scale(0.66)"><Checker x={0} y={0} color="A" /></g>
      <Arrow d="M126 34H36a8 8 0 0 0 0 16h30" tip="m60 44 7 6 -7 6" />
    </svg>
  )
}

const Blocked = ({ x, y }: { x: number; y: number }) => <path className={styles.blocked} d={`M${x - 5} ${y - 5}l10 10m0 -10l-10 10`} />

/** Kısa kurallar. Her madde masadaki görünümüyle anlatılır, metin çizim olmadan da yeterlidir. */
export function RulesSheet({ ref }: { ref: Ref<HTMLDialogElement> }) {
  const t = useText(kurallar)
  const items = [
    ['acilis', <span key="acilis" className={styles.dice} aria-hidden="true"><DieFace value={5} color="A" /><b>›</b><DieFace value={2} color="B" /></span>],
    ['yon', <Way key="yon" />],
    ['zar', <span key="zar" className={styles.dice} aria-hidden="true"><i data-secili><DieFace value={6} color="A" /></i><i data-harcandi><DieFace value={4} color="A" /></i></span>],
    ['kapi', (
      <Quarter key="kapi">
        <Pile point={6} color="A" count={2} />
        <Pile point={3} color="B" count={2} />
        <Arrow d="M27 40Q48 12 74 26" tip="" />
        <Blocked x={column(3)} y={34} />
      </Quarter>
    )],
    ['kirik', (
      <Quarter key="kirik">
        <Pile point={6} color="A" count={2} />
        <Pile point={3} color="B" count={1} />
        <circle className={styles.hit} cx={column(3)} cy={FLOOR - 9} r="10.4" />
        <Arrow d="M27 40Q52 14 78 46" tip="m70 43 8.5 4 1 -9.5" />
      </Quarter>
    )],
    ['toplama', (
      <Quarter key="toplama" tray>
        <Pile point={5} color="A" count={2} />
        <Pile point={3} color="A" count={2} />
        <Pile point={1} color="A" count={1} />
        {[0, 1, 2, 3].map(i => <rect key={i} className={styles.stored} x="138.5" y={70 - i * 5.5} width="15" height="4.2" rx="1.5" />)}
        <Arrow d="M120 52Q128 26 146 36" tip="m138.5 37.5 8 -1.5 -2 -8" />
      </Quarter>
    )],
  ] as const
  return (
    <Sheet ref={ref} title={t('baslik')}>
      <ul className={styles.rules}>
        {items.map(([key, art]) => (
          <li key={key}>
            {art}
            <div><h3>{t(key)}</h3><p>{t(`${key}Metin`)}</p></div>
          </li>
        ))}
      </ul>
      <h3>{t('sonuc')}</h3>
      <ol className={styles.results}>
        <li>{t('normal')}</li>
        <li>{t('mars')}</li>
        <li>{t('katmerli')}</li>
      </ol>
      <p>{t('sure', { sayi: matchPolicy.turnSeconds })}</p>
    </Sheet>
  )
}

/** Kısa oyun kuralları ve onları açan düğme. */
export function Rules({ className }: { className: string | undefined }) {
  const t = useText(kurallar)
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button type="button" className={className} onClick={() => dialog.current?.showModal()}>{t('baslik')}</button>
      <RulesSheet ref={dialog} />
    </>
  )
}

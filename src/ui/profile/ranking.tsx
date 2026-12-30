import { odul } from '@/i18n/messages/odul'
import type { Player } from '@/play/match-view'
import type { Rank, Ranking } from '@/shop'
import { Avatar } from '../avatar'
import { PointStar } from '../coin'
import { useLocale, useText } from '../locale-provider'
import { PlayerName } from '../player-name'
import { RowOpener } from '../row-opener'
import styles from './ranking.module.css'

/** Satırın tamamı oyuncunun profilini açar. */
function Row({ row, onOpen }: { row: Rank; onOpen: (player: Player) => void }) {
  const { rank, name, avatar, frame, effect, points, own } = row
  const t = useText(odul)
  const { locale } = useLocale()
  return (
    <li className={styles.row} data-ben={own}>
      <span className={styles.rank}>{rank}</span>
      <Avatar id={avatar} name="" size={40} frame={frame} />
      <span className={styles.name}><PlayerName name={name} effect={effect} />{own && <small> ({t('sen')})</small>}</span>
      <strong className={styles.points}><PointStar />{new Intl.NumberFormat(locale).format(points)}</strong>
      <RowOpener name={name} onOpen={() => onOpen(row)} />
    </li>
  )
}

/** En çok puanı olan oyuncular. Oyuncu ilk sıralarda değilse kendi yeri sona eklenir. */
export function RankingList({ ranking: { top, own }, onOpen }: { ranking: Ranking; onOpen: (player: Player) => void }) {
  const t = useText(odul)
  if (top.length === 0) return <p className={styles.note}>{t('siraBos')}</p>
  return (
    <section className={styles.ranking} aria-label={t('siralama')}>
      <p className={styles.note}>{t('siraNotu')}</p>
      <ol>{top.map((row, i) => <Row key={i} row={row} onOpen={onOpen} />)}</ol>
      {own && <ol className={styles.own}><Row row={own} onOpen={onOpen} /></ol>}
    </section>
  )
}

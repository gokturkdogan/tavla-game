import { odul } from '@/i18n/messages/odul'
import type { Rank, Ranking } from '@/shop'
import { Avatar } from '../avatar'
import { PointStar } from '../coin'
import { useLocale, useText } from '../locale-provider'
import { PlayerName } from '../player-name'
import styles from './ranking.module.css'

function Row({ row: { rank, name, avatar, frame, effect, points, own } }: { row: Rank }) {
  const t = useText(odul)
  const { locale } = useLocale()
  return (
    <li className={styles.row} data-ben={own}>
      <span className={styles.rank}>{rank}</span>
      <Avatar id={avatar} name="" size={40} frame={frame} />
      <span className={styles.name}><PlayerName name={name} effect={effect} />{own && <small> ({t('sen')})</small>}</span>
      <strong className={styles.points}><PointStar />{new Intl.NumberFormat(locale).format(points)}</strong>
    </li>
  )
}

/** En çok puanı olan oyuncular. Oyuncu ilk sıralarda değilse kendi yeri sona eklenir. */
export function RankingList({ ranking: { top, own } }: { ranking: Ranking }) {
  const t = useText(odul)
  if (top.length === 0) return <p className={styles.note}>{t('siraBos')}</p>
  return (
    <section className={styles.ranking} aria-label={t('siralama')}>
      <p className={styles.note}>{t('siraNotu')}</p>
      <ol>{top.map((row, i) => <Row key={i} row={row} />)}</ol>
      {own && <ol className={styles.own}><Row row={own} /></ol>}
    </section>
  )
}

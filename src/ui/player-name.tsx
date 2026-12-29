import type { EffectId } from '@/shop'
import styles from './player-name.module.css'

/** Oyuncunun adı ve satın aldığı isim efekti. Kesme ve hizalama dıştaki öğenindir. */
export function PlayerName({ name, effect }: { name: string; effect: EffectId | null }) {
  return effect ? <span className={styles.name} data-efekt={effect}>{name}</span> : name
}

import type { ReactNode } from 'react'
import styles from './spoken.module.css'

/** Yalnız ekran okuyucunun okuduğu yazı. Düğmenin tam adını taşır; `live` verilirse değişince kendiliğinden okunur. */
export const Spoken = ({ children, live = false }: { children: ReactNode; live?: boolean }) =>
  <span className={styles.spoken} role={live ? 'status' : undefined}>{children}</span>

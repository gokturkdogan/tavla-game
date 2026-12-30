import type { ReactNode } from 'react'
import styles from './icon-button.module.css'

/** Üst çubuktaki kare düğme, bir panel açar. Adını yalnız ekran okuyucu duyar. */
export function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return <button type="button" className={styles.button} aria-label={label} aria-haspopup="dialog" onClick={onClick}>{children}</button>
}

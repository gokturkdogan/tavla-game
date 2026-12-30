import styles from './row-button.module.css'

/** Oyuncu satırındaki eylem. Aynı yazılı düğmeler ekran okuyucuda oyuncunun adıyla ayrılır. */
export const RowButton = ({ strong = false, name, busy, onClick, children }: { strong?: boolean; name: string; busy: boolean; onClick: () => void; children: string }) => (
  <button type="button" className={styles.action} data-guclu={strong} aria-label={`${children}, ${name}`} disabled={busy} onClick={onClick}>{children}</button>
)

import styles from './back-button.module.css'

/** Üst çubukta amblemin solundaki geri düğmesi. Yazısızdır, adını ekran okuyucuya `label` verir. */
export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={styles.back} aria-label={label} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6.5-6.5L5 12l6.5 6.5" /></svg>
    </button>
  )
}

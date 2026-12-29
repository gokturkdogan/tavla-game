import styles from './coin.module.css'

/** Yanında yazısı olan küçük altın ve puan simgesi. Yazı boyuna uyar. */
export const Coin = () => (
  <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="#8a5a18" />
    <circle cx="12" cy="11.2" r="10.4" fill="#f0c04e" />
    <circle cx="12" cy="11.2" r="7.8" fill="#d99a2b" />
    <path fill="#ffe9a8" d="M12 4.8l1.9 4.1 4.4.5-3.3 3 .9 4.4L12 14.6l-3.9 2.2.9-4.4-3.3-3 4.4-.5z" />
  </svg>
)

export const PointStar = () => (
  <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#1c6f73" d="M12 1.5l3.2 6.9 7.5.9-5.6 5.1 1.5 7.4L12 18.1l-6.6 3.7 1.5-7.4L1.3 9.3l7.5-.9z" />
    <path fill="#7fe0d2" d="M12 1.5l3.2 6.9 7.5.9L12 13z" />
    <path fill="#b8f3ea" d="M12 1.5V13L1.3 9.3l7.5-.9z" />
    <path fill="#3fb3a8" d="M12 13l5.1 1.4 1.5 7.4L12 18.1zM12 13l-5.1 1.4-1.5 7.4L12 18.1z" />
  </svg>
)

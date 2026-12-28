import type { ReactNode } from 'react'
import { useFailureText, type Failure } from '../api'
import styles from './lobby.module.css'

/** Başlığın altındaki açıklama. Hata çıkınca onun yerine geçer, düğmeler parmağın altından kaymaz. */
export function StatusText({ failure, children }: { failure: Failure | null; children: ReactNode }) {
  const failureText = useFailureText()
  return (
    <>
      <span role="alert" className={styles.failure}>{failure && failureText(failure)}</span>
      {!failure && children}
    </>
  )
}

import { useId, type ComponentProps, type ReactNode } from 'react'
import { useFailureText, type Failure } from './api'
import styles from './field.module.css'

type Props = Omit<ComponentProps<'input'>, 'id' | 'className'> & { label: string; failure: Failure | null; hint?: ReactNode; /** Alanın içinde, sağda duran düğme. */ inside?: ReactNode }

/** Etiketi, ipucu ve hatası bağlı tek satırlık alan. Hata, ipucunun yerine geçer ve ekranı kaydırmaz. */
export function Field({ label, failure, hint, inside, ...input }: Props) {
  const id = useId()
  const failureText = useFailureText()
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.box} data-dugme={inside !== undefined}>
        <input
          {...input}
          id={id}
          className={styles.input}
          aria-invalid={failure !== null}
          aria-describedby={failure ? `${id}-hata` : hint ? `${id}-ipucu` : undefined}
        />
        {inside}
      </div>
      <div className={styles.note}>
        <p id={`${id}-hata`} className={styles.error} role="alert">{failure && failureText(failure)}</p>
        {hint && !failure && <p id={`${id}-ipucu`} className={styles.hint}>{hint}</p>}
      </div>
    </div>
  )
}

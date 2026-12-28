import type { ComponentProps } from 'react'
import styles from './button.module.css'

/** Ekranda tek `ana` eylem bulunur, diğerleri `ikincil` kalır. `tehlike` geri alınamayan karar içindir. */
export function Button({ tone, ...props }: { tone: 'ana' | 'ikincil' | 'tehlike' } & Omit<ComponentProps<'button'>, 'className'>) {
  return <button type="button" {...props} className={`${styles.button} ${styles[tone]}`} />
}

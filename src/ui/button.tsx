import type { ComponentProps } from 'react'
import styles from './button.module.css'

/** Ekranda tek `ana` eylem bulunur, diğerleri `ikincil` kalır. */
export function Button({ tone, ...props }: { tone: 'ana' | 'ikincil' } & Omit<ComponentProps<'button'>, 'className'>) {
  return <button type="button" {...props} className={`${styles.button} ${styles[tone]}`} />
}

'use client'

import type { ReactNode, Ref } from 'react'
import { ortak } from '@/i18n/messages/ortak'
import { Button } from './button'
import { useText } from './locale-provider'
import styles from './sheet.module.css'

/** Ekranın üstünde açılan ayar veya bilgi kutusu. Açan düğme `showModal` çağırır, odak kapanınca ona döner. */
export function Sheet({ ref, title, children }: { ref: Ref<HTMLDialogElement>; title: string; children: ReactNode }) {
  const t = useText(ortak)
  return (
    <dialog
      ref={ref}
      className={styles.sheet}
      aria-label={title}
      // Boş zemine dokunmak kapatır. İçerik kendi kutusunda durur, zemin yalnız dialog öğesidir.
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}
    >
      <form method="dialog" className={styles.form}>
        <h2>{title}</h2>
        <div className={styles.content}>{children}</div>
        <Button tone="ikincil" type="submit">{t('kapat')}</Button>
      </form>
    </dialog>
  )
}

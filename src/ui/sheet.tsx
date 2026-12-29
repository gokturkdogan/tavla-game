'use client'

import { useState, type ReactNode, type Ref } from 'react'
import { ortak } from '@/i18n/messages/ortak'
import { Button } from './button'
import { useText } from './locale-provider'
import styles from './sheet.module.css'

/** Ekranın üstünde açılan ayar veya bilgi kutusu. Açan düğme `showModal` çağırır, odak kapanınca ona döner. */
export function Sheet({ ref, title, closeText, wide, onClose, children }: { ref: Ref<HTMLDialogElement>; title: string; closeText?: string; wide?: boolean; onClose?: () => void; children: ReactNode }) {
  const t = useText(ortak)
  /** Kapanan kutunun içeriği yeniden kurulur, uzun metin her açılışta baştan başlar. */
  const [round, setRound] = useState(0)
  return (
    <dialog
      ref={ref}
      className={styles.sheet}
      data-genis={wide}
      aria-label={title}
      onClose={() => {
        setRound(round + 1)
        onClose?.()
      }}
      // Boş zemine dokunmak kapatır. İçerik kendi kutusunda durur, zemin yalnız dialog öğesidir.
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}
    >
      <form method="dialog" className={styles.form}>
        <h2>{title}</h2>
        <div key={round} className={styles.content}>{children}</div>
        <Button tone="ikincil" type="submit">{closeText ?? t('kapat')}</Button>
      </form>
    </dialog>
  )
}

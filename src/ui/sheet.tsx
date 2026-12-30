'use client'

import { useRef, useState, type ReactNode, type Ref } from 'react'
import { ortak } from '@/i18n/messages/ortak'
import { Button } from './button'
import { useText } from './locale-provider'
import styles from './sheet.module.css'

/** Kutuyu kapatır, yan panel önce sağa kayar. Hareket azaltılmışsa beklenecek geçiş yoktur. CSS'in kendi kapanış geçişi (`allow-discrete`) Safari'de çalışmaz. */
export async function closeSheet(box: HTMLDialogElement) {
  box.dataset.gidiyor = 'true'
  await Promise.allSettled(box.getAnimations().map(({ finished }) => finished))
  box.close()
}

/** Ekranın üstünde açılan ayar veya bilgi kutusu, `side` ile sağdan kayan panel. Açan düğme `showModal` çağırır, odak kapanınca ona döner. */
export function Sheet({ ref, title, closeText, wide, side, onClose, children }: { ref: Ref<HTMLDialogElement>; title: string; closeText?: string; wide?: boolean; side?: boolean; onClose?: () => void; children: ReactNode }) {
  const t = useText(ortak)
  /** Kapanan kutunun içeriği yeniden kurulur, uzun metin her açılışta baştan başlar. */
  const [round, setRound] = useState(0)
  const pressedOutside = useRef(false)
  const close = <Button tone="ikincil" onClick={event => closeSheet(event.currentTarget.closest('dialog')!)}>{closeText ?? t('kapat')}</Button>
  return (
    <dialog
      ref={ref}
      className={styles.sheet}
      data-genis={wide}
      data-yan={side}
      aria-label={title}
      onCancel={event => {
        event.preventDefault()
        void closeSheet(event.currentTarget)
      }}
      onClose={event => {
        delete event.currentTarget.dataset.gidiyor
        setRound(round + 1)
        onClose?.()
      }}
      // Boş zemine dokunmak kapatır. İçerik kendi kutusunda durur, zemin yalnız dialog öğesidir.
      // Yazı seçerken veya sürgü çekerken dışarıda bırakılan basış kapatmaz.
      onPointerDown={event => {
        pressedOutside.current = event.target === event.currentTarget
      }}
      onClick={event => {
        if (pressedOutside.current && event.target === event.currentTarget) void closeSheet(event.currentTarget)
      }}
    >
      <div className={styles.box}>
        <h2>{title}</h2>
        {/* Panelde kapatma düğmesi başlığın yanındadır, ilk odağı da o alır. */}
        {side && close}
        <div key={round} className={styles.content}>{children}</div>
        {!side && close}
      </div>
    </dialog>
  )
}

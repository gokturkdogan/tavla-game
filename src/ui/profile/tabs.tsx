'use client'

import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import styles from './tabs.module.css'
import { usePassed } from './use-passed'

type Tab<Id extends string> = { readonly id: Id; readonly title: string }

/** Tek seferde bir bölüm görünür. Ok tuşları bölümler arasında gezer. Kaydırınca sekmeler profil özetinin altında sabit kalır. */
export function Tabs<Id extends string>({ label, tabs, open, onOpen, children }: { label: string; tabs: readonly Tab<Id>[]; open: Id; onOpen: (id: Id) => void; children: ReactNode }) {
  const base = useId()
  const mark = useRef<HTMLSpanElement>(null)
  const stuck = usePassed(mark)
  function show(id: Id) {
    onOpen(id)
    // Sabitken seçilen bölüm ortasından değil başından açılır. Dört piksel pay, kesirli kaydırma yuvarlansa da sekmeleri sabit tutar.
    if (stuck) window.scrollBy(0, mark.current!.getBoundingClientRect().top + 4)
  }
  function move(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = (tabs.findIndex(({ id }) => id === open) + step + tabs.length) % tabs.length
    show(tabs[next]!.id)
    ;(event.currentTarget.children[next] as HTMLElement).focus({ preventScroll: stuck })
  }
  return (
    <div className={styles.section}>
      <span ref={mark} className={styles.mark} />
      <div role="tablist" aria-label={label} className={styles.tabs} data-sabit={stuck} onKeyDown={move}>
        {tabs.map(({ id, title }) => (
          <button key={id} type="button" role="tab" id={`${base}-${id}`} aria-selected={id === open} aria-controls={`${base}-panel`} tabIndex={id === open ? 0 : -1} onClick={() => show(id)}>
            {title}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-${open}`} className={styles.panel}>{children}</div>
    </div>
  )
}

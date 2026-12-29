'use client'

import { useId, type KeyboardEvent, type ReactNode } from 'react'
import styles from './tabs.module.css'

type Tab<Id extends string> = { readonly id: Id; readonly title: string }

/** Tek seferde bir bölüm görünür. Ok tuşları bölümler arasında gezer. */
export function Tabs<Id extends string>({ label, tabs, open, onOpen, children }: { label: string; tabs: readonly Tab<Id>[]; open: Id; onOpen: (id: Id) => void; children: ReactNode }) {
  const base = useId()
  function move(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = (tabs.findIndex(({ id }) => id === open) + step + tabs.length) % tabs.length
    onOpen(tabs[next]!.id)
    ;(event.currentTarget.children[next] as HTMLElement).focus()
  }
  return (
    <>
      <div role="tablist" aria-label={label} className={styles.tabs} onKeyDown={move}>
        {tabs.map(({ id, title }) => (
          <button key={id} type="button" role="tab" id={`${base}-${id}`} aria-selected={id === open} aria-controls={`${base}-panel`} tabIndex={id === open ? 0 : -1} onClick={() => onOpen(id)}>
            {title}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-${open}`} className={styles.panel}>{children}</div>
    </>
  )
}

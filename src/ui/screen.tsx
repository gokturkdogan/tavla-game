'use client'

import Image from 'next/image'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { ortak } from '@/i18n/messages/ortak'
import { Emblem } from './emblem'
import { LanguageSwitch } from './language-switch'
import { useText } from './locale-provider'
import styles from './screen.module.css'
import { leaveTable } from './table-handoff'

type Props = { title: string; text: ReactNode; profile?: ReactNode; children?: ReactNode }

/** Maç dışındaki ekranların iskeleti: üstte amblem, dil ve profil, ortada masa ve metin, altta eylemler. */
export function Screen({ title, text, profile, children }: Props) {
  const t = useText(ortak)
  const table = useRef<HTMLImageElement>(null)
  // Ekran kapanırken masanın yeri maça kalır.
  useLayoutEffect(() => {
    const image = table.current!
    return () => leaveTable(image)
  }, [])
  return (
    <div className={styles.screen}>
      <header className={styles.bar}>
        <Emblem size={40} />
        <LanguageSwitch />
        {profile}
      </header>
      <main className={styles.main}>
        <Image
          ref={table}
          className={styles.table}
          src="/brand/masa.webp"
          alt={t('masaGorseli')}
          width={1280}
          height={960}
          unoptimized
          priority
        />
        <div className={styles.intro}>
          <h1>{title}</h1>
          <p>{text}</p>
        </div>
        {children && <div className={styles.actions}>{children}</div>}
      </main>
    </div>
  )
}

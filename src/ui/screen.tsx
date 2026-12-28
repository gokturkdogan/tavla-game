'use client'

import Image from 'next/image'
import type { ReactNode } from 'react'
import { ortak } from '@/i18n/messages/ortak'
import { Emblem } from './emblem'
import { LanguageSwitch } from './language-switch'
import { useText } from './locale-provider'
import styles from './screen.module.css'

type Props = { title: string; text: ReactNode; profile?: ReactNode; children?: ReactNode }

/** Maç dışındaki ekranların iskeleti: üstte amblem, dil ve profil, ortada masa ve metin, altta eylemler. */
export function Screen({ title, text, profile, children }: Props) {
  const t = useText(ortak)
  return (
    <div className={styles.screen}>
      <header className={styles.bar}>
        <Emblem size={40} />
        <LanguageSwitch />
        {profile}
      </header>
      <main className={styles.main}>
        <Image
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

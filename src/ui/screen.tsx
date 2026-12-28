'use client'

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
        <picture className={styles.table}>
          <source media="(min-aspect-ratio: 1/1)" srcSet="/brand/masa-yatay.webp" width={1280} height={1000} />
          <img src="/brand/masa-dikey.webp" alt={t('masaGorseli')} width={1200} height={1080} fetchPriority="high" />
        </picture>
        <div className={styles.intro}>
          <h1>{title}</h1>
          <p>{text}</p>
        </div>
        {children && <div className={styles.actions}>{children}</div>}
      </main>
    </div>
  )
}

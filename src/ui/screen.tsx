'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { ortak } from '@/i18n/messages/ortak'
import { Emblem } from './emblem'
import { useText } from './locale-provider'
import { Picture } from './picture'
import { UpdateNotice } from './pwa/update-notice'
import styles from './screen.module.css'
import { SettingsMenu, type Account } from './settings/settings-menu'
import { leaveTable } from './table-handoff'

type Props = {
  title: string
  text?: ReactNode
  back?: ReactNode
  profile?: ReactNode
  /** Verilirse ad, avatar ve çıkış da ayar panelinde durur. */
  account?: Account
  /** Üst çubuğun altındaki maç daveti. */
  banner?: ReactNode
  picture?: boolean
  children?: ReactNode
}

/** Maç dışındaki ekranların iskeleti: üstte varsa geri düğmesi, amblem, ayarlar ve profil, ortada masa ve metin, altta eylemler. Uzun formlar masasız açılır. */
export function Screen({ title, text, back, profile, account, banner, picture = true, children }: Props) {
  const t = useText(ortak)
  const table = useRef<HTMLImageElement>(null)
  // Ekran kapanırken masanın yeri maça kalır.
  useLayoutEffect(() => {
    const image = table.current
    if (image) return () => leaveTable(image)
  }, [])
  return (
    <div className={styles.screen}>
      <header className={styles.bar}>
        <div className={styles.lead}>
          {back}
          <Emblem size={40} />
        </div>
        <SettingsMenu account={account} />
        {profile}
      </header>
      <UpdateNotice />
      {banner}
      <main className={picture ? styles.main : `${styles.main} ${styles.plain}`}>
        {picture && <Picture
          ref={table}
          className={styles.table}
          src="/brand/masa.webp"
          alt={t('masaGorseli')}
          width={1280}
          height={960}
          first
        />}
        <div className={styles.intro}>
          <h1>{title}</h1>
          {text && <p>{text}</p>}
        </div>
        {children && <div className={styles.actions}>{children}</div>}
      </main>
    </div>
  )
}

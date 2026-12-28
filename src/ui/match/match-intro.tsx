'use client'

import type { AvatarId } from '@/avatars'
import { opponent, type Color } from '@/game'
import { mac } from '@/i18n/messages/mac'
import { Avatar } from '../avatar'
import { useText } from '../locale-provider'
import styles from './match-intro.module.css'

export type Players = Readonly<Record<Color, { readonly name: string; readonly avatar: AvatarId }>>

/** Eşleşme anı: iki oyuncu karşı karşıya gelir, altlarında hangi renkle oynadıkları yazar. */
export function MatchIntro({ players, viewer }: { players: Players; viewer: Color }) {
  const t = useText(mac)
  return (
    <div className={styles.intro}>
      <h1 role="status">{t('rakipBulundu')}</h1>
      <div className={styles.pair}>
        {[viewer, opponent(viewer)].map(color => (
          <div key={color} className={styles.player}>
            <Avatar id={players[color].avatar} name="" size={88} />
            <strong>{players[color].name}</strong>
            <span className={styles.color}><i data-renk={color} aria-hidden="true" />{t(`renk${color}`)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

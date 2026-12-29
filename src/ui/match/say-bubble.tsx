'use client'

import { useEffect, useState } from 'react'
import { sound } from '@/audio/sound'
import { soz } from '@/i18n/messages/soz'
import type { Heard } from '@/play/hearing'
import { isEmojiId } from '@/says'
import { useText } from '../locale-provider'
import { Spoken } from '../spoken'
import { Emoji } from './emoji'
import styles from './say-bubble.module.css'

const SHOWN_MS = 4_500

/** Koltuğun son sözü. Kendininki avatarın üstünde, rakibinki altında açılır, sesiyle gelir ve kendiliğinden kapanır. Dokunuşu geçirir. */
export function SayBubble({ matchId, say, own }: { matchId: string; say: Heard[keyof Heard]; own: boolean }) {
  const t = useText(soz)
  const [closed, setClosed] = useState(0)
  const no = say?.fresh ? say.no : 0
  const seat = say?.seat
  useEffect(() => {
    if (no === 0) return
    sound().play('balon', { key: `${matchId} soz ${seat}${no}` })
    const timer = setTimeout(() => setClosed(no), SHOWN_MS)
    return () => clearTimeout(timer)
  }, [matchId, seat, no])
  return (
    // Boşken de sayfada kalır, ekran okuyucu yeni sözü bu alandan duyar.
    <span className={styles.place} data-taraf={own ? 'sen' : 'rakip'} role="status">
      {say && no > closed && (
        <span key={no} className={styles.bubble} data-soz={say.say}>
          <Spoken>{t(own ? 'sen' : 'rakip')}: </Spoken>
          {isEmojiId(say.say) ? <Emoji id={say.say} name={t(say.say)} size={56} /> : t(say.say)}
        </span>
      )}
    </span>
  )
}

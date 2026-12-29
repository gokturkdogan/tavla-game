import { odul } from '@/i18n/messages/odul'
import { profil } from '@/i18n/messages/profil'
import type { Player } from '@/play/match-view'
import { Avatar } from './avatar'
import { Coin } from './coin'
import { useLocale, useText } from './locale-provider'
import { PlayerName } from './player-name'
import styles from './profile-button.module.css'
import { Spoken } from './spoken'

/** Üst çubuktaki oyuncu ve altını. Dar ekranda ad görünmez, erişilebilir ad değişmez. */
export function ProfileButton({ player, gold, onClick }: { player: Player; gold: number; onClick: () => void }) {
  const t = useText(profil)
  const o = useText(odul)
  const { locale } = useLocale()
  return (
    <button type="button" className={styles.profile} onClick={onClick}>
      <Spoken>{t('ac', { ad: player.name })}, {o('altin', { sayi: gold })}</Spoken>
      <span className={styles.name} aria-hidden="true"><PlayerName name={player.name} effect={player.effect} /></span>
      <span className={styles.face} aria-hidden="true">
        <Avatar id={player.avatar} name="" size={44} frame={player.frame} />
        <span className={styles.gold}><Coin />{new Intl.NumberFormat(locale).format(gold)}</span>
      </span>
    </button>
  )
}

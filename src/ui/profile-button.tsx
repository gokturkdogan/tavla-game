import type { AvatarId } from '@/avatars'
import { profil } from '@/i18n/messages/profil'
import { Avatar } from './avatar'
import { useText } from './locale-provider'
import styles from './profile-button.module.css'

export type Player = { readonly name: string; readonly avatar: AvatarId }

/** Üst çubuktaki oyuncu. Dar ekranda yalnız avatar görünür, erişilebilir adı değişmez. */
export function ProfileButton({ player, onClick }: { player: Player; onClick: () => void }) {
  const t = useText(profil)
  return (
    <button type="button" className={styles.profile} aria-label={t('ac', { ad: player.name })} onClick={onClick}>
      <span className={styles.name}>{player.name}</span>
      <Avatar id={player.avatar} name="" size={44} />
    </button>
  )
}

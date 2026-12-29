import { avatarSrc, type AvatarId } from '@/avatars'
import styles from './avatar.module.css'
import { Picture } from './picture'

/** `name` boş verilirse avatar süs sayılır, örneğin yanında oyuncu adı yazıyorsa. */
export function Avatar({ id, name, size = 40 }: { id: AvatarId; name: string; size?: number }) {
  return <Picture className={styles.avatar} src={avatarSrc(id)} alt={name} width={size} height={size} />
}

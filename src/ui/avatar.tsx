import { avatarSrc, stillAvatarSrc, type AvatarId } from '@/avatars'
import type { FrameId } from '@/shop'
import styles from './avatar.module.css'
import { Picture } from './picture'

/** `name` boş verilirse avatar süs sayılır, örneğin yanında oyuncu adı yazıyorsa. Çerçeve avatarın dışına taşar, yerleşimi değiştirmez. */
export function Avatar({ id, name, size = 40, frame = null }: { id: AvatarId; name: string; size?: number; frame?: FrameId | null }) {
  const src = avatarSrc(id)
  const still = stillAvatarSrc(id)
  return (
    <span className={styles.avatar} data-cerceve={frame ?? undefined}>
      <picture>
        {/* Resmin içindeki hareketi CSS durduramaz, azaltılmış harekette duran çizim iner. */}
        {still !== src && <source media="(prefers-reduced-motion: reduce)" srcSet={still} />}
        <Picture src={src} alt={name} width={size} height={size} />
      </picture>
    </span>
  )
}

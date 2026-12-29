import { emojiSrc, stillEmojiSrc, type EmojiId } from '@/says'
import { Picture } from '../picture'

/** Hareketli ifade. Resmin içindeki hareketi CSS durduramaz, azaltılmış harekette duran çizim iner. */
export const Emoji = ({ id, name, size }: { id: EmojiId; name: string; size: number }) => (
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcSet={stillEmojiSrc(id)} />
    <Picture src={emojiSrc(id)} alt={name} width={size} height={size} />
  </picture>
)

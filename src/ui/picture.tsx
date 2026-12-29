import type { ComponentProps } from 'react'

type Props = Omit<ComponentProps<'img'>, 'style'> & { src: string; alt: string; width: number; height: number; first?: boolean }

/**
 * Yayındaki boyutuyla hazır yerel görsel. `next/image` bunlarda küçültme yapmaz,
 * üstelik güvenlik kuralının kapattığı satır içi biçim yazar. `first`: sayfa açılırken görünen görsel, önceden iner.
 */
export function Picture({ first = false, alt, ...image }: Props) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...image} alt={alt} decoding="async" loading={first ? undefined : 'lazy'} fetchPriority={first ? 'high' : undefined} />
}

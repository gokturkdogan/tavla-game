import Image from 'next/image'

/** Süs amaçlı amblem. Marka adı yanında yazıyla verildiği için ekran okuyucuya okunmaz. */
export function Emblem({ size, tone = 'koyu' }: { size: number; tone?: 'koyu' | 'acik' }) {
  return <Image src={`/brand/amblem-${tone}.svg`} alt="" width={size} height={size} unoptimized priority />
}

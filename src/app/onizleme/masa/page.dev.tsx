import type { CheckerSetId, DiceSetId } from '@/shop'
import { TablePreview } from './preview'

type Search = Promise<Record<string, string | string[] | undefined>>

/** Yalnız geliştirmede açılan 3D masa. Örnek: /onizleme/masa?sahne=yigin&oyuncu=B&bakis=dik&pul=pul-gul&zar=zar-neon */
export default async function TablePage({ searchParams }: { searchParams: Search }) {
  const { sahne, oyuncu, bakis, kare, ikram, pul, zar } = await searchParams
  return (
    <TablePreview
      initial={{ scene: String(sahne ?? 'acilis'), viewer: oyuncu === 'B' ? 'B' : 'A', view: bakis === 'dik' ? 'dik' : 'capraz' }}
      bare={kare !== undefined}
      worn={{ checkers: (pul as CheckerSetId | undefined) ?? null, dice: (zar as DiceSetId | undefined) ?? null }}
      served={Number(ikram ?? 0)}
    />
  )
}

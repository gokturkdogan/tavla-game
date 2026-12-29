import { TablePreview } from './preview'

type Search = Promise<Record<string, string | string[] | undefined>>

/** Yalnız geliştirmede açılan 3D masa. Örnek: /onizleme/masa?sahne=yigin&oyuncu=B&bakis=dik */
export default async function TablePage({ searchParams }: { searchParams: Search }) {
  const { sahne, oyuncu, bakis, kare, ikram } = await searchParams
  return (
    <TablePreview
      initial={{ scene: String(sahne ?? 'acilis'), viewer: oyuncu === 'B' ? 'B' : 'A', view: bakis === 'dik' ? 'dik' : 'capraz' }}
      bare={kare !== undefined}
      served={Number(ikram ?? 0)}
    />
  )
}

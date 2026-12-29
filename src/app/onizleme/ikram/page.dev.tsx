'use client'

import { use, useEffect, useRef, useState } from 'react'
import { treatIds, type TreatId } from '@/shop'
import styles from './page.module.css'

/** Yalnız geliştirmede açılan ikram vitrini. Küçük resimler buradan çekilir. Örnek: /onizleme/ikram?urun=cay&donus=0.5 */
export default function TreatPreview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { urun, donus = '0' } = use(searchParams)
  const shelf = useRef<HTMLElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let gone = false
    void Promise.all([import('@/scene/studio'), import('@/scene/treat-portrait')]).then(([{ createStudio }, { drawTreat }]) => {
      if (gone) return
      const studio = createStudio()
      for (const canvas of shelf.current!.querySelectorAll('canvas')) drawTreat(studio, canvas, canvas.dataset.ikram as TreatId, Number(donus))
      studio.dispose()
      setReady(true)
    })
    return () => { gone = true }
  }, [urun, donus])
  return <main ref={shelf} className={styles.shelf}>{treatIds.filter(id => !urun || id === urun).map(id => <canvas key={id} className={styles.item} data-ikram={id} data-hazir={ready} />)}</main>
}

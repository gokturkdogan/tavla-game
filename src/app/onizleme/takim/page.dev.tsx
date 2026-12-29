'use client'

import { use, useEffect, useRef, useState } from 'react'
import { boardSetIds, checkerSetIds, diceSetIds, wearKindOf, type BoardSetId, type CheckerSetId, type DiceSetId } from '@/shop'
import styles from './page.module.css'

type SetId = CheckerSetId | DiceSetId | BoardSetId

/** Yalnız geliştirmede açılan pul, zar ve tahta vitrini. Mağazanın küçük resimleri buradan çekilir. Örnek: /onizleme/takim?urun=pul-gul */
export default function SetPreview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { urun } = use(searchParams)
  const shelf = useRef<HTMLElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let gone = false
    void Promise.all([import('@/scene/studio'), import('@/scene/set-portrait')]).then(([{ createStudio }, { drawBoard, drawCheckers, drawDice }]) => {
      if (gone) return
      const studio = createStudio()
      for (const canvas of shelf.current!.querySelectorAll('canvas')) {
        const id = canvas.dataset.takim as SetId
        const kind = wearKindOf(id)
        if (kind === 'board') drawBoard(studio, canvas, id as BoardSetId)
        else if (kind === 'dice') drawDice(studio, canvas, id as DiceSetId)
        else drawCheckers(studio, canvas, id as CheckerSetId)
      }
      studio.dispose()
      setReady(true)
    })
    return () => { gone = true }
  }, [urun])
  return <main ref={shelf} className={styles.shelf}>{[...checkerSetIds, ...diceSetIds, ...boardSetIds].filter(id => !urun || id === urun).map(id => <canvas key={id} className={styles.item} data-takim={id} data-hazir={ready} />)}</main>
}

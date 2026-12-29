'use client'

import { use, useEffect, useRef, useState } from 'react'
import { checkerSetIds, diceSetIds, type CheckerSetId, type DiceSetId } from '@/shop'
import styles from './page.module.css'

const isDice = (id: string): id is DiceSetId => (diceSetIds as readonly string[]).includes(id)

/** Yalnız geliştirmede açılan pul ve zar vitrini. Mağazanın küçük resimleri buradan çekilir. Örnek: /onizleme/takim?urun=pul-gul */
export default function SetPreview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { urun } = use(searchParams)
  const shelf = useRef<HTMLElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let gone = false
    void Promise.all([import('@/scene/studio'), import('@/scene/set-portrait')]).then(([{ createStudio }, { drawCheckers, drawDice }]) => {
      if (gone) return
      const studio = createStudio()
      for (const canvas of shelf.current!.querySelectorAll('canvas')) {
        const id = canvas.dataset.takim as CheckerSetId | DiceSetId
        if (isDice(id)) drawDice(studio, canvas, id)
        else drawCheckers(studio, canvas, id)
      }
      studio.dispose()
      setReady(true)
    })
    return () => { gone = true }
  }, [urun])
  return <main ref={shelf} className={styles.shelf}>{[...checkerSetIds, ...diceSetIds].filter(id => !urun || id === urun).map(id => <canvas key={id} className={styles.item} data-takim={id} data-hazir={ready} />)}</main>
}

'use client'

import { use, useEffect, useRef, useState } from 'react'
import type { Show } from '@/scene/shop-stage'
import { boardSetIds, checkerSetIds, diceSetIds, wearKindOf, type BoardSetId, type CheckerSetId, type DiceSetId } from '@/shop'
import styles from './page.module.css'

type SetId = CheckerSetId | DiceSetId | BoardSetId

declare global {
  interface Window {
    /** Yalnız önizlemede, canlı gösteriler. README klipleri bunları oynatır. */
    vitrin?: readonly Show[]
  }
}

/** Yalnız geliştirmede açılan pul, zar ve tahta vitrini. Mağazanın küçük resimleri buradan çekilir. Örnek: /onizleme/takim?urun=pul-gul, dükkân kutusundaki canlı gösteriler için /onizleme/takim?canli=dice */
export default function SetPreview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { urun, canli } = use(searchParams)
  const shelf = useRef<HTMLElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!canli) return
    let gone = false
    let shows: readonly Show[] = []
    void Promise.all([import('@/scene/board-show'), import('@/scene/checker-show'), import('@/scene/dice-show')]).then(([{ createBoardShow }, { createCheckerShow }, { createDiceShow }]) => {
      if (gone) return
      shows = [...shelf.current!.querySelectorAll('canvas')].map(canvas => {
        const id = canvas.dataset.takim as SetId
        const kind = wearKindOf(id)
        return (kind === 'board' ? createBoardShow(canvas, id as BoardSetId, null) : kind === 'dice' ? createDiceShow(canvas, id as DiceSetId) : createCheckerShow(canvas, id as CheckerSetId))!
      })
      window.vitrin = shows
      setReady(true)
    })
    return () => {
      gone = true
      for (const show of shows) show.dispose()
    }
  }, [canli])
  useEffect(() => {
    if (canli) return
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
  }, [urun, canli])
  return <main ref={shelf} className={styles.shelf}>{[...checkerSetIds, ...diceSetIds, ...boardSetIds].filter(id => canli ? wearKindOf(id) === canli : !urun || id === urun).map(id => <canvas key={id} className={styles.item} data-takim={id} data-hazir={ready} />)}</main>
}

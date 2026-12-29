'use client'

import { useEffect, useRef, useState } from 'react'
import { odul } from '@/i18n/messages/odul'
import type { Show } from '@/scene/shop-stage'
import type { BoardSetId, CheckerSetId, DiceSetId } from '@/shop'
import { Button } from '../button'
import { useText } from '../locale-provider'
import { Picture } from '../picture'
import styles from './shop.module.css'

type Item = { kind: 'dice'; id: DiceSetId } | { kind: 'checkers'; id: CheckerSetId } | { kind: 'board'; id: BoardSetId }
/** `checkers`: tahtanın üstüne dizilen, oyuncunun kendi pulları. */
type Props = Item & { checkers: CheckerSetId | null }

/** Üç boyutlu sahne yalnız kutu açılınca indirilir. */
const openShow = async ({ kind, id, checkers }: Props): Promise<(canvas: HTMLCanvasElement) => Show | null> => {
  if (kind === 'dice') {
    const { createDiceShow } = await import('@/scene/dice-show')
    return canvas => createDiceShow(canvas, id)
  }
  if (kind === 'board') {
    const { createBoardShow } = await import('@/scene/board-show')
    return canvas => createBoardShow(canvas, id, checkers)
  }
  const { createCheckerShow } = await import('@/scene/checker-show')
  return canvas => createCheckerShow(canvas, id)
}

/**
 * Zar, pul ve tahta kutusunun canlı gösterisi: açılınca bir kez oynar, düğmeyle yinelenir. Pulun altında iki rengin adı yazar.
 * Hareketi azaltan oyuncuda ve 3D açılamayan cihazda yalnız takımın resmi kalır.
 */
export function SetStage({ kind, id, checkers }: Props) {
  const t = useText(odul)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [show, setShow] = useState<Show | null>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let gone = false
    let opened: Show | null = null
    openShow({ kind, id, checkers } as Props).then(create => {
      if (gone) return
      opened = create(canvas.current!)
      opened?.play()
      setShow(opened)
    }).catch(() => {})
    return () => {
      gone = true
      opened?.dispose()
    }
  }, [kind, id, checkers])
  return (
    <>
      <figure className={styles.show}>
        <div className={styles.stage} data-canli={show !== null}>
          <Picture src={`/sets/${id}.webp`} alt="" width={280} height={200} />
          <canvas ref={canvas} aria-hidden="true" />
        </div>
        {kind === 'checkers' && <figcaption><span>{t('beyazken')}</span><span>{t('siyahken')}</span></figcaption>}
      </figure>
      {show && <Button tone="ikincil" onClick={() => show.play()}>{t(kind === 'dice' ? 'yenidenAt' : 'yenidenOynat')}</Button>}
    </>
  )
}

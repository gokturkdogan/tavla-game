'use client'

import { useEffect, useRef, useState } from 'react'
import { odul } from '@/i18n/messages/odul'
import type { DiceShow } from '@/scene/dice-show'
import type { DiceSetId } from '@/shop'
import { Button } from '../button'
import { useText } from '../locale-provider'
import { Picture } from '../picture'
import styles from './shop.module.css'

/**
 * Zar kutusunun canlı atışı: açılınca bir kez atar, düğmeyle yinelenir.
 * Hareketi azaltan oyuncuda ve 3D açılamayan cihazda yalnız takımın resmi kalır.
 */
export function DiceStage({ id }: { id: DiceSetId }) {
  const t = useText(odul)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [show, setShow] = useState<DiceShow | null>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let gone = false
    let opened: DiceShow | null = null
    import('@/scene/dice-show').then(({ createDiceShow }) => {
      if (gone) return
      opened = createDiceShow(canvas.current!, id)
      opened?.roll()
      setShow(opened)
    }).catch(() => {})
    return () => {
      gone = true
      opened?.dispose()
    }
  }, [id])
  return (
    <>
      <div className={styles.stage} data-canli={show !== null}>
        <Picture src={`/sets/${id}.webp`} alt="" width={280} height={200} />
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      {show && <Button tone="ikincil" onClick={() => show.roll()}>{t('yenidenAt')}</Button>}
    </>
  )
}

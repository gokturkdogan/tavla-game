'use client'

import { use, useEffect, useRef, useState } from 'react'
import { treatIds, type TreatId } from '@/shop'
import styles from './page.module.css'

function Item({ id, turn }: { id: TreatId; turn: number }) {
  const host = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    // Bırakılan bağlam aynı canvas'ta yeniden açılamaz.
    const canvas = document.createElement('canvas')
    host.current!.append(canvas)
    let close: (() => void) | undefined
    let gone = false
    void import('@/scene/treat-portrait').then(({ drawTreat }) => {
      if (gone) return
      close = drawTreat(canvas, id, turn)
      setReady(true)
    })
    return () => {
      gone = true
      close?.()
      canvas.remove()
    }
  }, [id, turn])
  return <div ref={host} className={styles.item} data-ikram={id} data-hazir={ready} />
}

/** Yalnız geliştirmede açılan ikram vitrini. Küçük resimler buradan çekilir. Örnek: /onizleme/ikram?urun=cay&donus=0.5 */
export default function TreatPreview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { urun, donus = '0' } = use(searchParams)
  return <main className={styles.shelf}>{treatIds.filter(id => !urun || id === urun).map(id => <Item key={id} id={id} turn={Number(donus)} />)}</main>
}

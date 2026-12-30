'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { sound } from '@/audio/sound'
import type { Claim, Pool } from '@/daily'
import type { Player } from '@/play/match-view'
import type { ChestShow, Moment } from '@/scene/chest-show'
import { ChestPicture } from './daily-icons'
import styles from './daily.module.css'

type Props = {
  player: Player
  kind: Pool | 'altin'
  /** İstek sunucudayken sandık titrer. */
  busy: boolean
  gift: Pick<Claim, 'gold' | 'item'> | null
  /** Hediye sahnede yerine oturdu, adı yazılabilir. */
  onShown: () => void
  onTap?: () => void
}

/** Sandığın üç boyutlu sahnesi. Yalnız kutu açılınca indirilir, 3D açılamayan cihazda sandığın resmi kalır. */
export function GiftStage({ player, kind, busy, gift, onShown, onTap }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  /** Sahne inene kadar `undefined`, açılamıyorsa null. */
  const [show, setShow] = useState<ChestShow | null>()
  const { name, avatar } = player

  useEffect(() => {
    let gone = false
    let opened: ChestShow | null = null
    import('@/scene/chest-show').then(({ createChestShow }) => {
      if (gone) return
      opened = createChestShow(canvas.current!, kind, { name, avatar })
      setShow(opened)
    }).catch(() => { if (!gone) setShow(null) })
    return () => {
      gone = true
      opened?.dispose()
    }
  }, [kind, name, avatar])

  const hear = useEffectEvent((moment: Moment) => {
    if (moment === 'titre') sound().play('sandik')
    if (moment === 'ac') for (const [i, delay] of [0.5, 0.68, 0.9, 1.05].entries()) sound().play('altin', { delay, strength: 0.7 - 0.1 * i, pan: i % 2 ? 0.3 : -0.3 })
    if (moment === 'hediye') {
      sound().play('kazanma', { strength: 0.7 })
      onShown()
    }
  })
  const given = gift !== null
  const present = useEffectEvent(() => {
    if (show) show.open(gift!, moment => hear(moment))
    else hear('hediye')
  })
  useEffect(() => { if (show !== undefined && given) present() }, [show, given])
  useEffect(() => {
    if (given) return
    if (busy) show?.charge()
    else show?.calm()
  }, [show, given, busy])

  return (
    // Sandığa dokunmak da açar. Klavye ve ekran okuyucu aynı işi alttaki düğmeyle yapar.
    <div className={styles.stage} data-canli={Boolean(show)} data-dokunulur={Boolean(onTap)} onClick={onTap}>
      {show === null && <ChestPicture open={given} />}
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  )
}

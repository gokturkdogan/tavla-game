'use client'

import { useEffect, useRef, useState } from 'react'
import type { Board, Color } from '@/game'
import { hata } from '@/i18n/messages/hata'
import { mac } from '@/i18n/messages/mac'
import type { View } from '@/scene/camera'
import type { TableScene } from '@/scene/table-scene'
import { useText } from './locale-provider'
import styles from './table-canvas.module.css'

type Props = {
  board: Board
  /** Masaya hangi oyuncunun yerinden bakıldığı. */
  viewer: Color
  view?: View
  /** Yalnız ölçüm ve test içindir. Sahne kapanınca null gelir. */
  onScene?: (scene: TableScene | null) => void
}

/** Ekran kartı bağlamı bu kadar kez üst üste kaybolursa yeniden kurmak bırakılır. */
const MAX_RESTARTS = 3

/**
 * 3D masa. Üst öğeyi doldurur, üst öğenin iç boşluğu (padding) masanın girmeyeceği alandır.
 * Three.js ilk gösterimde ayrı parça olarak iner.
 */
export function TableCanvas({ board, viewer, view = 'capraz', onScene }: Props) {
  const t = useText(mac)
  const errorText = useText(hata)
  const host = useRef<HTMLDivElement>(null)
  const [scene, setScene] = useState<TableScene | null>(null)
  const [failed, setFailed] = useState(false)
  const [restarts, setRestarts] = useState(0)

  useEffect(() => {
    // Bırakılan WebGL bağlamı aynı canvas'ta yeniden açılamaz, bu yüzden her kurulum kendi canvas'ını getirir.
    const canvas = document.createElement('canvas')
    let created: TableScene | null = null
    let closed = false
    const lost = () => {
      if (closed) return
      if (restarts < MAX_RESTARTS) setRestarts(restarts + 1)
      else setFailed(true)
    }
    import('@/scene/table-scene').then(({ createTableScene }) => {
      if (closed) return
      created = createTableScene(canvas)
      if (!created) return setFailed(true)
      canvas.addEventListener('webglcontextlost', lost)
      host.current?.append(canvas)
      setScene(created)
    }).catch(() => { if (!closed) setFailed(true) })
    return () => {
      closed = true
      canvas.remove()
      created?.dispose()
      setScene(null)
    }
  }, [restarts])

  useEffect(() => {
    onScene?.(scene)
  }, [scene, onScene])

  useEffect(() => {
    scene?.setBoard(board, viewer)
  }, [scene, board, viewer])

  useEffect(() => {
    const element = host.current
    if (!scene || !element) return
    const fit = () => {
      const { paddingTop, paddingRight, paddingBottom, paddingLeft } = getComputedStyle(element)
      const insets = { top: parseFloat(paddingTop), right: parseFloat(paddingRight), bottom: parseFloat(paddingBottom), left: parseFloat(paddingLeft) }
      scene.setFrame({ width: element.clientWidth, height: element.clientHeight, insets }, view)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element, { box: 'content-box' })
    observer.observe(element, { box: 'border-box' })
    return () => observer.disconnect()
  }, [scene, view])

  return (
    <div ref={host} className={styles.table} role="img" aria-label={t('masa')} data-hazir={scene !== null || failed}>
      {!scene && <p className={styles.note} role="status">{failed ? errorText('masaAcilmadi') : t('masaKuruluyor')}</p>}
    </div>
  )
}

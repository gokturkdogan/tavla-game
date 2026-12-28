'use client'

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type HTMLAttributes } from 'react'
import type { Board, Color } from '@/game'
import { hata } from '@/i18n/messages/hata'
import { mac } from '@/i18n/messages/mac'
import type { PictureBox, View } from '@/scene/camera'
import type { Contact } from '@/scene/contact'
import type { Roll } from '@/scene/dice'
import type { Spot } from '@/scene/layout'
import type { Marks } from '@/scene/marks'
import type { TableScene, Waiting } from '@/scene/table-scene'
import { useText } from './locale-provider'
import styles from './table-canvas.module.css'
import { takeTable } from './table-handoff'

type PointerHandlers = Pick<HTMLAttributes<HTMLElement>, `onPointer${'Down' | 'Move' | 'Up' | 'Cancel' | 'Leave'}` | 'onLostPointerCapture'>
type Props = {
  /** Son öğe gösterilecek tahtadır, öncekiler oraya hangi adımlarla gelindiğidir. */
  path: readonly Board[]
  /** Tahta geçmişten devralındı, pullar uçmadan yerine konur. */
  instant?: boolean
  /** Masaya hangi oyuncunun yerinden bakıldığı. */
  viewer: Color
  view?: View
  marks?: { readonly player: Color; readonly marks: Marks; readonly hover: Spot | null }
  roll?: Roll | Waiting | null
  /** Bu atış daha önce bitti, zarlar hareketsiz konur. */
  rested?: boolean
  /** Zarlar durunca, masa açılamadıysa hemen çağrılır. */
  onRest?: () => void
  /** Son pul inince, masa açılamadıysa hemen çağrılır. */
  onArrive?: (board: Board) => void
  onContact?: (contact: Contact) => void
  pointer?: PointerHandlers
  /** Yalnız ölçüm ve test içindir. Sahne kapanınca null gelir. */
  onScene?: (scene: TableScene | null) => void
}

/** Ekran kartı bağlamı bu kadar kez üst üste kaybolursa yeniden kurmak bırakılır. */
const MAX_RESTARTS = 3

/**
 * 3D masa. Üst öğeyi doldurur, üst öğenin iç boşluğu (padding) masanın girmeyeceği alandır.
 * Three.js ilk gösterimde ayrı parça olarak iner.
 */
export function TableCanvas({ path, instant = false, viewer, view = 'capraz', marks, roll = null, rested = false, onRest, onArrive, onContact, pointer, onScene }: Props) {
  const t = useText(mac)
  const errorText = useText(hata)
  const host = useRef<HTMLDivElement>(null)
  const [scene, setScene] = useState<TableScene | null>(null)
  const [failed, setFailed] = useState(false)
  const [restarts, setRestarts] = useState(0)
  /** Lobiden devralınan görsel. Sahne hazır olana kadar masanın yerini tutar, sonra canlı masaya dönüşür. */
  const [picture, setPicture] = useState<PictureBox | null>(null)
  const heard = useEffectEvent((contact: Contact) => onContact?.(contact))

  useLayoutEffect(() => {
    const box = takeTable()
    // İlk boyamadan önce yerleşir, lobi ile maç arasında boş kare görünmez.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (box) setPicture(box)
  }, [])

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
      created = createTableScene(canvas, contact => heard(contact))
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

  const arrived = useEffectEvent((board: Board) => onArrive?.(board))
  const place = useEffectEvent((table: TableScene) => table.setPath(path, viewer, () => arrived(path.at(-1)!), instant))

  useEffect(() => {
    onScene?.(scene)
  }, [scene, onScene])

  useEffect(() => {
    if (scene) place(scene)
    else if (failed) arrived(path.at(-1)!)
  }, [scene, failed, path, viewer])

  const settled = useEffectEvent(() => onRest?.())
  const throwNow = useEffectEvent((table: TableScene) => table.setRoll(roll, !rested, settled))
  const rollKey = roll && ('id' in roll ? roll.id : 'waiting')
  useEffect(() => {
    if (scene) throwNow(scene)
    else if (failed) settled()
  }, [scene, failed, rollKey])

  useEffect(() => {
    if (marks) scene?.setMarks(marks.marks, marks.player, marks.hover)
  }, [scene, marks])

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

  const glide = useEffectEvent((table: TableScene) => { if (picture) table.enter(picture) })
  useEffect(() => {
    if (scene) glide(scene)
  }, [scene])

  return (
    <div
      ref={host}
      className={styles.table}
      role="img"
      aria-label={t('masa')}
      data-hazir={scene !== null || failed}
      data-dokunulur={pointer ? '' : undefined}
      onContextMenu={pointer && (event => event.preventDefault())}
      {...pointer}
    >
      {picture && !failed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.picture} src="/brand/masa.webp" alt="" style={picture} data-gitti={scene !== null} onTransitionEnd={() => setPicture(null)} />
      )}
      {(failed || (!scene && !picture)) && <p className={styles.note} role="status">{failed ? errorText('masaAcilmadi') : t('masaKuruluyor')}</p>}
    </div>
  )
}

'use client'

import { useEffect, useEffectEvent, useRef, useState, type PointerEvent, type RefObject } from 'react'
import type { Color } from '@/game'
import type { DraftEvent, From, Target } from '@/play/draft'
import type { Spot } from '@/scene/layout'
import type { TableScene } from '@/scene/table-scene'
import { placeOf, spotOf } from './spots'

type Options = {
  scene: RefObject<TableScene | null>
  /** Sırası gelen renk. Dokunma kapalıyken null. */
  player: Color | null
  sources: readonly From[]
  targetsOf: (from: From) => readonly Target[]
  dispatch: (event: DraftEvent) => void
}
type Point = { x: number; y: number }
type Gesture = { id: number; start: Point; touch: boolean; spot: Spot | null; from: From | null; dragging: boolean }

/** Bu kadar pikselden kısa kayma dokunuştur. */
const SLOP = { touch: 8, mouse: 4 }
/** Sürüklenen pul parmağın altında kalmasın diye bu kadar piksel yukarıda durur. */
const FINGER = 30
/** Aynı yere bundan hızlı ikinci dokunuş sayılmaz. */
const DOUBLE_TAP = 350

/** Masadaki dokun-seç ve sürükle-bırak. Aynı anda tek işaretçi dinlenir. */
export function useTableInput({ scene, player, sources, targetsOf, dispatch }: Options) {
  const gesture = useRef<Gesture | null>(null)
  const lastTap = useRef<{ spot: Spot | null; at: number }>({ spot: null, at: -Infinity })
  const [hover, setHover] = useState<Spot | null>(null)

  /** Yarım kalan hareketi iz bırakmadan kapatır. */
  const abort = () => {
    if (gesture.current?.dragging) scene.current?.release()
    gesture.current = null
    setHover(null)
    dispatch({ type: 'cancel' })
  }
  const interrupted = useEffectEvent(abort)
  useEffect(() => {
    const stop = () => interrupted()
    const hidden = () => { if (document.hidden) interrupted() }
    window.addEventListener('blur', stop)
    window.addEventListener('resize', stop)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('blur', stop)
      window.removeEventListener('resize', stop)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [])
  useEffect(() => {
    if (player !== null) return
    if (gesture.current?.dragging) scene.current?.release()
    gesture.current = null
  }, [player, scene])

  const lifted = ({ touch, start }: Gesture, { clientX: x, clientY: y }: PointerEvent): Point => {
    const moved = Math.hypot(x - start.x, y - start.y)
    return { x, y: y - (touch ? FINGER * Math.min(1, moved / 40) : 0) }
  }
  /** Bırakılırsa pulun gideceği yer, oynanamıyorsa null. */
  const landingAt = (from: From, at: Point): Target | null => {
    const place = player && placeOf(player, scene.current?.pick(at) ?? null)
    return targetsOf(from).find(({ to }) => to === place) ?? null
  }

  const pointer = {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (!player || gesture.current || !event.isPrimary || event.button !== 0) return
      const start = { x: event.clientX, y: event.clientY }
      const spot = scene.current?.pick(start) ?? null
      const place = placeOf(player, spot)
      event.currentTarget.setPointerCapture(event.pointerId)
      gesture.current = {
        id: event.pointerId, start, spot, touch: event.pointerType !== 'mouse', dragging: false,
        from: sources.find(from => from === place) ?? null,
      }
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const now = gesture.current
      if (!player) return
      if (!now) {
        if (event.pointerType === 'mouse') setHover(scene.current?.pick({ x: event.clientX, y: event.clientY }) ?? null)
        return
      }
      if (now.id !== event.pointerId || now.from === null) return
      const moved = Math.hypot(event.clientX - now.start.x, event.clientY - now.start.y)
      if (!now.dragging) {
        if (moved < (now.touch ? SLOP.touch : SLOP.mouse)) return
        now.dragging = true
        dispatch({ type: 'lift', from: now.from })
      }
      const at = lifted(now, event)
      scene.current?.drag(player, spotOf(player, now.from), at)
      const target = landingAt(now.from, at)
      setHover(target && spotOf(player, target.to))
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const now = gesture.current
      if (!now || now.id !== event.pointerId) return
      gesture.current = null
      setHover(null)
      if (!player) return
      if (now.dragging && now.from !== null) {
        const target = landingAt(now.from, lifted(now, event))
        // Tek yolu olan hedefte pul bırakıldığı yerden iner. Soru sorulacaksa veya yer yanlışsa önce geri döner.
        if (target?.routes.length !== 1) scene.current?.release()
        dispatch({ type: 'move', from: now.from, to: target?.to ?? null })
        return
      }
      const repeated = lastTap.current.spot === now.spot && event.timeStamp - lastTap.current.at < DOUBLE_TAP
      lastTap.current = { spot: now.spot, at: event.timeStamp }
      if (!repeated) dispatch({ type: 'tap', at: placeOf(player, now.spot) })
    },
    onPointerCancel(event: PointerEvent<HTMLElement>) {
      if (gesture.current?.id === event.pointerId) abort()
    },
    // Normal bırakmada hareket zaten kapanmıştır, buraya yalnız yakalama elden giderse iş düşer.
    onLostPointerCapture(event: PointerEvent<HTMLElement>) {
      if (gesture.current?.id === event.pointerId) abort()
    },
    onPointerLeave() {
      if (!gesture.current) setHover(null)
    },
  }
  return { pointer, hover: player ? hover : null }
}

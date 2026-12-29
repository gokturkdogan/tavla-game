'use client'

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type HTMLAttributes, type RefObject } from 'react'
import type { Board, Color } from '@/game'
import { mac } from '@/i18n/messages/mac'
import type { Treat } from '@/play/match-view'
import type { PictureBox, View } from '@/scene/camera'
import type { Contact } from '@/scene/contact'
import type { Roll } from '@/scene/dice'
import type { Spot } from '@/scene/layout'
import type { Marks } from '@/scene/marks'
import type { TableScene, Waiting } from '@/scene/table-scene'
import { plainSets, type Sets } from '@/shop'
import { FlatBoard } from './flat-board'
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
  /** Tahtanın yanında duran ikramlar. Masa açıkken gelenler yukarıdan iner. */
  treats?: readonly Treat[]
  /** Oyuncuların pul ve zar takımları. */
  sets?: Readonly<Record<Color, Sets>>
  /** Zarlar durunca, masa açılamadıysa hemen çağrılır. */
  onRest?: () => void
  /** Son pul inince çağrılır. */
  onArrive?: (board: Board) => void
  onContact?: (contact: Contact) => void
  pointer?: PointerHandlers
  /** 3D açılamazsa çizilen sade tahtada dokunulan yer. */
  onTap?: (spot: Spot) => void
  /** Yalnız ölçüm ve test içindir. Sahne kapanınca null gelir. */
  onScene?: (scene: TableScene | null) => void
}

const noTreats: readonly Treat[] = []
const ownSets = { A: plainSets, B: plainSets }
/** Ekran kartı bağlamı bu kadar kez üst üste kaybolursa yeniden kurmak bırakılır. */
const MAX_LOSSES = 3
/** Bu kadar ayakta kalan masanın önceki kayıpları unutulur. */
const STEADY_MS = 30_000
/** 3D parçası inmediyse bu aralıklarla yeniden istenir. Oyun bu sırada sade tahtada sürer. */
const RETRY_MS = [2_000, 5_000, 15_000, 30_000]

/** 3D masayı kurar ve ayakta tutar. `failed` iken sade tahta gösterilir, masa sonradan kurulursa ona dönülür. */
function useScene(host: RefObject<HTMLDivElement | null>, onContact: (contact: Contact) => void) {
  const [scene, setScene] = useState<TableScene | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const losses = useRef(0)
  const misses = useRef(0)
  const heard = useEffectEvent(onContact)

  useEffect(() => {
    // Bırakılan WebGL bağlamı aynı canvas'ta yeniden açılamaz, bu yüzden her kurulum kendi canvas'ını getirir.
    const canvas = document.createElement('canvas')
    let created: TableScene | null = null
    let closed = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const again = () => setAttempt(attempt + 1)
    const whenVisible = () => { if (!document.hidden) again() }
    const drop = () => {
      canvas.remove()
      created?.dispose()
      created = null
      setScene(null)
    }
    const lost = () => {
      if (closed) return
      clearTimeout(timer)
      if (++losses.current > MAX_LOSSES) {
        drop()
        setFailed(true)
      } else if (document.hidden) {
        // Telefon bağlamı arka planda geri alır. Orada kurulan masa yine gider, oyuncu dönünce kurulur.
        document.addEventListener('visibilitychange', whenVisible)
      } else again()
    }
    import('@/scene/table-scene').then(({ createTableScene }) => {
      if (closed) return
      created = createTableScene(canvas, contact => heard(contact))
      if (!created) return setFailed(true)
      canvas.addEventListener('webglcontextlost', lost)
      host.current?.append(canvas)
      setScene(created)
      setFailed(false)
      timer = setTimeout(() => { losses.current = 0 }, STEADY_MS)
    }).catch(() => {
      if (closed) return
      setFailed(true)
      const wait = RETRY_MS[misses.current++]
      if (wait) timer = setTimeout(again, wait)
    })
    return () => {
      closed = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', whenVisible)
      drop()
    }
  }, [host, attempt])

  return { scene, failed }
}

/**
 * 3D masa. Üst öğeyi doldurur, üst öğenin iç boşluğu (padding) masanın girmeyeceği alandır.
 * Three.js ilk gösterimde ayrı parça olarak iner. Cihaz 3D açamıyorsa aynı oyun sade tahtada oynanır.
 */
export function TableCanvas({ path, instant = false, viewer, view = 'capraz', marks, roll = null, rested = false, treats = noTreats, sets = ownSets, onRest, onArrive, onContact, pointer, onTap, onScene }: Props) {
  const t = useText(mac)
  const host = useRef<HTMLDivElement>(null)
  const { scene, failed } = useScene(host, contact => onContact?.(contact))
  /** Lobiden devralınan görsel. Sahne hazır olana kadar masanın yerini tutar, sonra canlı masaya dönüşür. */
  const [picture, setPicture] = useState<PictureBox | null>(null)
  if (failed && picture) setPicture(null)

  useLayoutEffect(() => {
    const box = takeTable()
    // İlk boyamadan önce yerleşir, lobi ile maç arasında boş kare görünmez.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (box) setPicture(box)
  }, [])

  // İlk çizimden önce giyinir, oyun sırasında takım değişmesi beklenmez ama değişirse yerinde yenilenir.
  useEffect(() => {
    scene?.setSets(sets)
  }, [scene, sets])

  const arrived = useEffectEvent((board: Board) => onArrive?.(board))
  const place = useEffectEvent((table: TableScene) => table.setPath(path, viewer, () => arrived(path.at(-1)!), instant))

  useEffect(() => {
    onScene?.(scene)
  }, [scene, onScene])

  useEffect(() => {
    if (scene) place(scene)
  }, [scene, path, viewer])

  const settled = useEffectEvent(() => onRest?.())
  const throwNow = useEffectEvent((table: TableScene) => table.setRoll(roll, !rested, settled))
  const rollKey = roll && ('id' in roll ? roll.id : 'waiting')
  useEffect(() => {
    if (scene) throwNow(scene)
    else if (failed) settled()
  }, [scene, failed, rollKey])

  // Sahne ilk bağlanınca duran ikramlar yerinde belirir, sonradan gelen iner.
  const served = useRef<TableScene | null>(null)
  const serve = useEffectEvent((table: TableScene) => {
    table.setTreats(treats, viewer, served.current === table)
    served.current = table
  })
  useEffect(() => {
    if (scene) serve(scene)
  }, [scene, treats, viewer])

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

  // Kutu iki tahtada da aynıdır, sahne geri gelince kendi canvas'ını buraya koyar.
  if (failed) {
    return (
      <div ref={host} className={styles.table} data-hazir>
        <FlatBoard path={path} instant={instant} viewer={viewer} marks={marks} treats={treats} onTap={onTap} onArrive={board => onArrive?.(board)} onContact={contact => onContact?.(contact)} />
      </div>
    )
  }
  return (
    <div
      ref={host}
      className={styles.table}
      role="img"
      aria-label={t('masa')}
      data-hazir={scene !== null}
      data-dokunulur={pointer ? '' : undefined}
      onContextMenu={pointer && (event => event.preventDefault())}
      {...pointer}
    >
      {picture && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.picture} src="/brand/masa.webp" alt="" style={picture} data-gitti={scene !== null} onTransitionEnd={() => setPicture(null)} />
      )}
      {!scene && !picture && <p className={styles.note} role="status">{t('masaKuruluyor')}</p>}
    </div>
  )
}

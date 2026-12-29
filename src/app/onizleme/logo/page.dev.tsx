'use client'

import { use, useEffect, useRef, useState } from 'react'

/** Yalnız geliştirmede açılan logo sahnesi. E-postadaki GIF'in kareleri buradan çekilir. Tek kare: /onizleme/logo?an=1.5 */
export default function LogoPreview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { an } = use(searchParams)
  const host = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    // Bırakılan bağlam aynı canvas'ta yeniden açılamaz.
    const canvas = document.createElement('canvas')
    canvas.style.width = '100%'
    host.current!.append(canvas)
    let stop: (() => void) | undefined
    let gone = false
    void import('@/scene/logo-scene').then(({ createLogoScene, LOGO_SECONDS }) => {
      if (gone) return
      const logo = createLogoScene(canvas, 1600, 800)
      let frame = 0
      const play = (now: number) => {
        logo.draw((now / 1000) % LOGO_SECONDS)
        frame = requestAnimationFrame(play)
      }
      // Betik her kareyi `kare` olayıyla kendisi ister.
      const pick = (event: Event) => logo.draw((event as CustomEvent<number>).detail)
      canvas.addEventListener('kare', pick)
      if (an === undefined) frame = requestAnimationFrame(play)
      else logo.draw(Number(an))
      canvas.dataset.sure = String(LOGO_SECONDS)
      stop = () => {
        cancelAnimationFrame(frame)
        logo.dispose()
      }
      setReady(true)
    })
    return () => {
      gone = true
      stop?.()
      canvas.remove()
    }
  }, [an])
  return <main ref={host} data-hazir={ready} style={{ maxWidth: '50rem', margin: 'auto' }} />
}

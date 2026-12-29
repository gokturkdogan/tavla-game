'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useEffectEvent } from 'react'
import { guardGestures } from '../gesture-guard'
import { watchInstall } from './install-offer'
import { startWorker } from './worker-client'

// Tarayıcının kurulum teklifi sayfa canlanmadan gelebilir.
watchInstall()

/** Kök düzende bir kez durur: servis çalışanını kurar, tarayıcının dondurduğu sayfa geri gelince içeriği sunucudan yeniler, ekranı büyüten hareketleri durdurur. */
export function AppAgent() {
  const router = useRouter()
  const refresh = useEffectEvent(() => router.refresh())
  useEffect(() => {
    startWorker()
    const shown = (event: PageTransitionEvent) => { if (event.persisted) refresh() }
    window.addEventListener('pageshow', shown)
    return () => window.removeEventListener('pageshow', shown)
  }, [])
  useEffect(guardGestures, [])
  return null
}

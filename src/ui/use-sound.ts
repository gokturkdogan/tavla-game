'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { serverSettings, sound } from '@/audio/sound'

/** Bu ekran açıkken ilk dokunuş sesi uyandırır. */
export function useSoundReady(): void {
  useEffect(() => sound().attach(), [])
}

const subscribe = (listener: () => void) => sound().subscribe(listener)
export const useSoundSettings = () => useSyncExternalStore(subscribe, () => sound().getSettings(), serverSettings)

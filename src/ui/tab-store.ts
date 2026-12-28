import { useSyncExternalStore } from 'react'

/** Yalnız bu sekmede yaşayan metin. Sayfa yenilense de kalır, sekme kapanınca silinir. Depo kapalıysa açık sayfada tutulur. */
export function createTabStore(key: string) {
  const listeners = new Set<() => void>()
  let memory: string | null = null

  const read = (): string | null => {
    try {
      return sessionStorage.getItem(key)
    } catch {
      return memory
    }
  }
  const subscribe = (notify: () => void) => {
    listeners.add(notify)
    return () => { listeners.delete(notify) }
  }
  return {
    read,
    write(value: string | null): void {
      memory = value
      try {
        if (value === null) sessionStorage.removeItem(key)
        else sessionStorage.setItem(key, value)
      } catch {
        // Değer bellekte kaldı.
      }
      listeners.forEach(notify => notify())
    },
    useValue: () => useSyncExternalStore(subscribe, read, () => null),
  }
}

import { useSyncExternalStore } from 'react'

const PREFIX = 'sedef-'
/** Açılmış depolar. Hepsi aynı ön eki taşır. */
const stores = new Map<string, (value: null) => void>()

/** Yalnız bu sekmede yaşayan metin. Sayfa yenilense de kalır, sekme kapanınca silinir. Depo kapalıysa açık sayfada tutulur. */
export function createTabStore(key: `${typeof PREFIX}${string}`) {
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
  const write = (value: string | null): void => {
    memory = value
    try {
      if (value === null) sessionStorage.removeItem(key)
      else sessionStorage.setItem(key, value)
    } catch {
      // Değer bellekte kaldı.
    }
    listeners.forEach(notify => notify())
  }
  stores.set(key, write)
  return {
    read,
    write,
    useValue: () => useSyncExternalStore(subscribe, read, () => null),
  }
}

/** Sekmedeki bütün depoları boşaltır. Modülü bu açılışta yüklenmemiş depo da silinir. */
export function clearTabStores(kept: readonly string[] = []): void {
  stores.forEach((write, key) => { if (!kept.includes(key)) write(null) })
  try {
    Object.keys(sessionStorage).filter(key => key.startsWith(PREFIX) && !kept.includes(key)).forEach(key => sessionStorage.removeItem(key))
  } catch {
    // Depo kapalıysa bellekteki değerler zaten silindi.
  }
}

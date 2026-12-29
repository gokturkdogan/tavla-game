import { useSyncExternalStore } from 'react'

/** Chrome'un kurulum teklifi. TypeScript'in DOM tiplerinde yoktur. */
type InstallPrompt = Event & { prompt: () => Promise<unknown> }
/** `istem` tarayıcının kendi penceresi, `ios` paylaş menüsünün anlatımı. */
export type InstallWay = 'istem' | 'ios'

let offer: InstallPrompt | null = null
const listeners = new Set<() => void>()

function setOffer(next: InstallPrompt | null): void {
  offer = next
  listeners.forEach(notify => notify())
}

const installed = (): boolean =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

/** iPadOS kendini Mac diye tanıtır. Uygulama içi tarayıcıların kimliğinde Safari geçmez, ana ekrana ekleme de yoktur. */
const appleBrowser = (): boolean =>
  (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
  /Safari\//.test(navigator.userAgent)

const current = (): InstallWay | null => (installed() ? null : offer ? 'istem' : appleBrowser() ? 'ios' : null)

export function watchInstall(): void {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', event => {
    // Tarayıcının kendi şeridi yerine lobideki düğme kullanılır.
    event.preventDefault()
    setOffer(event as InstallPrompt)
  })
  window.addEventListener('appinstalled', () => setOffer(null))
}

/** Teklif bir kez kullanılır. Oyuncu vazgeçerse tarayıcı uygun görünce yenisini verir. */
export function askInstall(): void {
  const prompt = offer
  setOffer(null)
  prompt?.prompt().catch(() => {})
}

function subscribe(notify: () => void): () => void {
  const mode = window.matchMedia('(display-mode: standalone)')
  listeners.add(notify)
  mode.addEventListener('change', notify)
  return () => {
    listeners.delete(notify)
    mode.removeEventListener('change', notify)
  }
}

/** Kurulum desteklenmiyorsa veya oyun zaten uygulama olarak açıksa null. */
export const useInstallWay = (): InstallWay | null => useSyncExternalStore(subscribe, current, () => null)

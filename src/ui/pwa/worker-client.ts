import { useSyncExternalStore } from 'react'
import { version, type WorkerMessage } from '@/pwa/policy'

/** Tarayıcı her açılışta kendisi de bakar. Bu, günlerce açık kalan ekran içindir. */
const CHECK_EVERY_MS = 10 * 60_000
/** Yeni çalışan bu sürede yönetimi almazsa sayfa yine yenilenir, sayfalar zaten ağdan gelir. */
const SWITCH_LIMIT_MS = 3_000

let registration: ServiceWorkerRegistration | null = null
/** Bu sayfadan yeni olan çalışan. Oyuncu yenileyene kadar bekler. */
let newer: ServiceWorker | null = null
let checkedAt = 0
const listeners = new Set<() => void>()

const tell = (worker: ServiceWorker, message: WorkerMessage, ports: MessagePort[] = []) => worker.postMessage(message, ports)

/** Çalışana bu sayfanın sürümünü söyler. Aynı sürümse kendisi geçer, değilse yenileme önerilir. */
function compare(worker: ServiceWorker): void {
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => {
    newer = worker
    listeners.forEach(notify => notify())
  }
  tell(worker, { type: 'surum', version }, [port2])
}

function watch(worker: ServiceWorker | null): void {
  if (!worker) return
  // İlk kurulumda yerini alacağı bir çalışan yoktur, beklemeden etkinleşir.
  const installed = () => { if (worker.state === 'installed' && registration?.active) compare(worker) }
  worker.addEventListener('statechange', installed)
  installed()
}

export function checkForUpdate(): void {
  if (!registration || Date.now() - checkedAt < CHECK_EVERY_MS) return
  checkedAt = Date.now()
  registration.update().catch(() => {})
}

async function register(): Promise<void> {
  registration = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
  checkedAt = Date.now()
  watch(registration.waiting)
  watch(registration.installing)
  registration.addEventListener('updatefound', () => watch(registration!.installing))
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate() })
}

let started = false
/** Sayfa başına bir kez. Çalışan kurulamazsa oyun aynı şekilde sürer, yalnız çevrimdışı ekran gelmez. */
export function startWorker(): void {
  if (started || !('serviceWorker' in navigator)) return
  started = true
  if (process.env.NODE_ENV !== 'production') {
    // Aynı adreste daha önce çalışmış üretim derlemesi geliştirmeyi etkilemesin.
    void navigator.serviceWorker.getRegistrations().then(all => all
      .filter(({ active }) => active?.scriptURL === `${location.origin}/sw.js`)
      .forEach(old => void old.unregister()))
    return
  }
  // Saklanacak dosyalar ilk ekranla bant genişliği yarışına girmez.
  const begin = () => void register().catch(() => {})
  if (document.readyState === 'complete') begin()
  else window.addEventListener('load', begin, { once: true })
}

/** Yalnız oyuncu isteyince çalışır ve yalnız bu sekmeyi yeniler. */
export function applyUpdate(): void {
  const reload = () => location.reload()
  if (newer?.state !== 'installed') return reload()
  navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true })
  setTimeout(reload, SWITCH_LIMIT_MS)
  tell(newer, { type: 'etkinles' })
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => { listeners.delete(notify) }
}
export const useUpdateReady = (): boolean => useSyncExternalStore(subscribe, () => newer !== null, () => false)

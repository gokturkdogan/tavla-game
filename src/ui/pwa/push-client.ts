import { useEffect, useEffectEvent, useState } from 'react'
import { send } from '../api'
import { createTabStore } from '../tab-store'

/** `yok` tarayıcının desteklemediği, `engelli` oyuncunun izin vermediği cihazdır. Durum okunana kadar null. */
export type PushState = 'acik' | 'kapali' | 'engelli' | 'yok'

/** Bu sekmede sunucuya bildirilmiş abonelik. */
const known = createTabStore('sedef-cihaz')
/** Çıkış, yanıt vermeyen tarayıcıyı bundan uzun beklemez. */
const FORGET_LIMIT_MS = 2_000

const supported = (): boolean => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** Abonelik eski bir sunucu anahtarına bağlıysa artık ileti alamaz. */
function matches({ options }: PushSubscription, key: string): boolean {
  if (!options.applicationServerKey) return true
  const bytes = String.fromCharCode(...new Uint8Array(options.applicationServerKey))
  return btoa(bytes).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '') === key
}

/** Aboneliği açar veya yeniler, sonra bu oturuma yazar. Kaydedilemezse false. */
async function connect(key: string): Promise<boolean> {
  const { pushManager } = await navigator.serviceWorker.ready
  let subscription = await pushManager.getSubscription()
  if (subscription && !matches(subscription, key)) {
    await subscription.unsubscribe()
    subscription = null
  }
  subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  const { endpoint, keys } = subscription.toJSON()
  if (!endpoint || !keys?.p256dh || !keys.auth) return false
  if (await send('PUT', '/api/cihaz', { endpoint, p256dh: keys.p256dh, auth: keys.auth })) return false
  known.write(endpoint)
  return true
}

async function look(key: string): Promise<PushState> {
  if (!supported()) return 'yok'
  if (Notification.permission === 'denied') return 'engelli'
  const { pushManager } = await navigator.serviceWorker.ready
  const subscription = await pushManager.getSubscription()
  if (!subscription || Notification.permission !== 'granted') return 'kapali'
  // Yeni oturumda sunucu bu cihazı tanımaz, her açılışta bir kez hatırlatılır.
  if (known.read() !== subscription.endpoint || !matches(subscription, key)) await connect(key).catch(() => false)
  return 'acik'
}

/** Tarayıcıdaki aboneliği siler. Sunucudaki kayıt silinmese de eski adres artık ileti almaz. */
async function disconnect(): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration()
  await (await registration?.pushManager.getSubscription())?.unsubscribe()
}

/** Çıkıştan sonra çağrılır. Sunucudaki kayıt oturumla birlikte silinmiştir, hiç atmaz. */
export async function forgetPush(): Promise<void> {
  if (!supported()) return
  await Promise.race([disconnect().catch(() => {}), new Promise(resolve => { setTimeout(resolve, FORGET_LIMIT_MS) })])
}

/** Bölümü açan oyuncu haberi görmüştür, telefonda bekleyen bildirimler kapanır. */
export async function clearNotices(): Promise<void> {
  if (!supported()) return
  const registration = await navigator.serviceWorker.getRegistration()
  const notices = await registration?.getNotifications()
  notices?.forEach(notice => notice.close())
}

/** Bu cihazın bildirim izni. `key` sunucunun açık anahtarıdır, yoksa özellik kapalıdır. */
export function usePush(key: string | null) {
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const refresh = useEffectEvent(() => {
    if (key && !busy) look(key).then(setState, () => setState('yok'))
  })
  useEffect(() => {
    refresh()
    // Oyuncu izni ayarlardan değiştirip dönmüş olabilir.
    const shown = () => { if (!document.hidden) refresh() }
    document.addEventListener('visibilitychange', shown)
    return () => document.removeEventListener('visibilitychange', shown)
  }, [])

  /** Sonuçtaki durumu döndürür. Değişmediyse null. */
  async function change(work: () => Promise<PushState | null>): Promise<PushState | null> {
    setBusy(true)
    const next = await work().catch(() => null)
    setBusy(false)
    if (next) setState(next)
    return next
  }
  return {
    state,
    busy,
    turnOn: () => change(async () => {
      if (!key) return null
      // Tarayıcı izni yalnız dokunuşun hemen ardından sorar, önüne başka iş girmez.
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') return permission === 'denied' ? 'engelli' : 'kapali'
      if (await connect(key)) return 'acik'
      await disconnect()
      return null
    }),
    turnOff: () => change(async () => {
      await disconnect()
      known.write(null)
      await send('DELETE', '/api/cihaz')
      return 'kapali'
    }),
  }
}

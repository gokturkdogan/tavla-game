import type { Locale } from '@/i18n/locale'

const MINUTE = 60_000
const units = [['day', 24 * 60 * MINUTE], ['hour', 60 * MINUTE], ['minute', MINUTE]] as const

/** “5 dakika önce”, “dün”. Bir dakikadan yenisi ve saati geri kalmış cihaz “şimdi” görür. */
export function ago(at: string, now: number, locale: Locale): string {
  const passed = now - Date.parse(at)
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const [unit, size] = units.find(([, ms]) => passed >= ms) ?? ['second', Infinity]
  return format.format(-Math.floor(Math.max(0, passed) / size) || 0, unit)
}

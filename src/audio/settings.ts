/** 0–1 arası düzeyler. Ortam sesi kullanıcı açana kadar kapalıdır. */
export type SoundSettings = { readonly muted: boolean; readonly master: number; readonly effects: number; readonly ambience: number }
export const defaultSettings: SoundSettings = { muted: false, master: 0.8, effects: 1, ambience: 0 }

const KEY = 'sedef-ses'
type Store = Pick<Storage, 'getItem' | 'setItem'>

export function parseSettings(text: string | null): SoundSettings {
  let saved: Partial<Record<keyof SoundSettings, unknown>>
  try {
    saved = JSON.parse(text ?? '{}') ?? {}
  } catch {
    return defaultSettings
  }
  const level = (name: 'master' | 'effects' | 'ambience') => {
    const value = saved[name]
    return typeof value === 'number' && value >= 0 && value <= 1 ? value : defaultSettings[name]
  }
  return { muted: saved.muted === true, master: level('master'), effects: level('effects'), ambience: level('ambience') }
}

/** Depolama kapalıysa tercih yalnız sayfa açıkken geçerlidir. */
export function loadSettings(store: () => Store): SoundSettings {
  try {
    return parseSettings(store().getItem(KEY))
  } catch {
    return defaultSettings
  }
}
export function saveSettings(store: () => Store, settings: SoundSettings): void {
  try {
    store().setItem(KEY, JSON.stringify(settings))
  } catch {
    // Gizli sekmede yazılamayabilir, oyun sürer.
  }
}

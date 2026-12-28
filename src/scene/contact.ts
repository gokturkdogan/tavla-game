/** Sahnedeki fiziksel temas. Sesi sahne değil, dinleyen seçer. */
export type Contact = {
  readonly kind: 'die' | 'checker' | 'hit' | 'tray'
  /** 0–1. */
  readonly strength: number
  /** Masadaki yatay yer, birim hane genişliği. */
  readonly x: number
  /** Hareketsiz geçişte üst üste binmesin diye milisaniye. */
  readonly delay?: number
}

/** Bundan geç fark edilen temas bildirilmez: sekme arkada kalmıştır. Zayıf telefonun seyrek kareleri bu payın içindedir. */
export const LATE_MS = 400

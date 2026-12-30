const key = 'tavla-gunluk'

/** Günün sandığı bu cihazda kendiliğinden bir kez açılır. Kayıt tutulamazsa yalnız bu ziyarette hatırlanır. */
let last: string | null = null
export const greeted = {
  has(day: string): boolean {
    try {
      return last === day || localStorage.getItem(key) === day
    } catch {
      return last === day
    }
  },
  add(day: string): void {
    last = day
    try {
      localStorage.setItem(key, day)
    } catch {}
  },
}

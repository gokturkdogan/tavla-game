/** Onay kodunun kuralları. Sunucu uygular, giriş ekranı aynı sayılarla geri sayar. */
export const loginPolicy = {
  codeLength: 6,
  codeSeconds: 5 * 60,
  resendSeconds: 60,
  attempts: 3,
} as const

/** Uzunluk yeterlidir, işaret veya büyük harf istenmez. Üst sınır özetleme maliyetini sınırlar. */
export const passwordLength = { min: 8, max: 128 } as const

export type PasswordError = 'sifreKisa' | 'sifreUzun'

export function passwordError(password: string): PasswordError | null {
  if (password.length > passwordLength.max) return 'sifreUzun'
  return [...password.trim()].length < passwordLength.min ? 'sifreKisa' : null
}

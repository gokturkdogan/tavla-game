/** Giriş kodunun kuralları. Sunucu uygular, giriş ekranı aynı sayılarla geri sayar. */
export const loginPolicy = {
  codeLength: 6,
  codeSeconds: 5 * 60,
  resendSeconds: 60,
  attempts: 3,
} as const

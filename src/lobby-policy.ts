/** Eşleşme sürelerinin tek ayarı. */
export const lobbyPolicy = {
  /** Yenilenmeyen bekleyiş bu kadar sonra biter. Uygulama kapanınca kayıt kendiliğinden düşer. */
  queueSeconds: 30,
  roomSeconds: 10 * 60,
  /** Rövanş isteği yenilenmezse bu kadar sonra geçersizdir, masadan kalkan oyuncu yeni maça alınmaz. */
  rematchSeconds: 10,
  /** Bekleyen ekranın durum sorma aralığı. */
  pollMs: 2_000,
} as const

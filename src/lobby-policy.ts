/** Eşleşme sürelerinin tek ayarı. */
export const lobbyPolicy = {
  /** Yenilenmeyen bekleyiş bu kadar sonra biter. Uygulama kapanınca kayıt kendiliğinden düşer. */
  queueSeconds: 30,
  roomSeconds: 10 * 60,
  /** Adıyla çağrılan oyuncunun yanıt süresi. Kısa tutulur, davet eden ekrandan çoktan ayrılmışken maç başlamasın. */
  inviteSeconds: 5 * 60,
  /** Rövanş isteği yenilenmezse bu kadar sonra geçersizdir, masadan kalkan oyuncu yeni maça alınmaz. */
  rematchSeconds: 10,
} as const

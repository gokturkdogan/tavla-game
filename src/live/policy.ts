/** Canlı eşitlemenin sıklıkları. Süreler ortalamadır, her bekleyişe `jitter` kadar rastgele sapma eklenir. */
export const livePolicy = {
  /** Rakibin hamlesi beklenirken. */
  fastMs: 2_000,
  /** Eşleşme, davet ve rövanş beklenirken. */
  waitMs: 3_000,
  /** Sıra bu oyuncudayken. Yalnız rakibin teslimi ve diğer sekme görülür. */
  ownTurnMs: 5_000,
  /** Bildirim kanalı açıkken. Kaybolan son bildirim en geç bu kadar sonra telafi edilir. */
  checkMs: 15_000,
  jitter: 0.25,
  /** Yanıtsız kalan sorgunun ilk ve en uzun tekrar aralığı. */
  retryMs: 1_000,
  maxRetryMs: 30_000,
  /** Bu kadar yanıtsız kalan istek zayıf bağlantı sayılır. */
  slowMs: 3_000,
  /** Bildirim izninin ömrü. İstemci dolmadan yeniler. */
  grantSeconds: 15 * 60,
  /** Sunucunun bildirim için bekleyeceği en uzun süre. */
  publishMs: 2_000,
} as const

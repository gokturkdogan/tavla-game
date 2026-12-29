/** Maçta gönderilen hazır sözler ve hareketli ifadeler. Serbest metin yoktur, istek yalnız kimliği taşır. */
export const phraseIds = ['selam', 'bol-sans', 'guzel-hamle', 'ne-zar', 'sansa-bak', 'eyvah', 'dusuneyim', 'oyna', 'hizli', 'tesekkurler', 'iyi-oyundu', 'rovans'] as const
export const emojiIds = ['kahkaha', 'uzgun', 'kizgin', 'havali', 'sevgi', 'saskin', 'dusunceli', 'uykulu', 'alkis', 'ates'] as const
export const sayIds = [...phraseIds, ...emojiIds] as const

export type PhraseId = (typeof phraseIds)[number]
export type EmojiId = (typeof emojiIds)[number]
export type SayId = (typeof sayIds)[number]

/** Aynı oyuncunun iki sözü arasında geçmesi gereken süre. Kararı sunucu verir. */
export const SAY_GAP_MS = 5_000
/** Bundan eski söz ekrana gelmez. Sayfa yenilenince veya arka plandan dönünce geçmiş yeniden konuşmaz. */
export const SAY_FRESH_MS = 12_000

export const isSayId = (value: unknown): value is SayId => sayIds.some(id => id === value)
export const isEmojiId = (value: unknown): value is EmojiId => emojiIds.some(id => id === value)

export const emojiSrc = (id: EmojiId) => `/says/${id}.svg`
/** Azaltılmış harekette inen, aynı çizimin duran hâli. */
export const stillEmojiSrc = (id: EmojiId) => `/says/${id}-sabit.svg`

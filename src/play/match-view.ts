import type { AvatarId } from '@/avatars'
import type { Action, Color, Dice, GameState, WinKind } from '@/game'

/** Tahta dışı bitiş. `player` kaybeden taraftır, `kind` rakibin kazandığı puanı belirler. */
export type EndEvent = { readonly type: 'resign' | 'timeout'; readonly player: Color; readonly kind: WinKind }
export type MatchEvent = Action | EndEvent
export type Ending = { readonly winner: Color; readonly kind: WinKind; readonly reason: 'board' | EndEvent['type'] }

/** Katılımcının gördüğü maç. Kullanıcı kimliği ve e-posta taşımaz. */
export type MatchView = {
  readonly id: string
  /** Her olayda artar. İstemci daha küçük sürümlü görüntüyü yok sayar. */
  readonly revision: number
  readonly state: GameState
  readonly ending: (Ending & { readonly points: 1 | 2 | 3 }) | null
  /** Bu sürümü doğuran olay. */
  readonly last: MatchEvent | null
  /** Masada duran zarlar. `id` atışın sürümüdür. Hamle oynanmış olsa da son atış kalır, aradaki sürümü kaçıran ekran doğru zarı görür. */
  readonly roll: { readonly id: number; readonly dice: Dice; readonly colors: readonly [Color, Color] } | null
  /** Sıradaki oyuncunun kalan süresi. Cihaz saatine güvenmemek için son tarih değil süre gider. */
  readonly remainingMs: number | null
  readonly seat: Color
  readonly players: Readonly<Record<Color, { readonly name: string; readonly avatar: AvatarId }>>
}

/**
 * `GET /api/matches/{id}?after=N` yanıtı. Değişiklik yoksa yalnız sürüm ve süre gelir.
 * `events`, N'den sonraki olaylardır. Çok geride kalan ekrana gönderilmez, o son durumu doğrudan gösterir.
 */
export type MatchNews = {
  readonly revision: number
  readonly remainingMs: number | null
  readonly match?: MatchView
  readonly events?: readonly MatchEvent[]
  readonly rematch?: Rematch
}

/** Biten maçın rövanş durumu. `gone`: rakip istemedi veya başka masaya geçti. */
export type Rematch = {
  readonly accepted: boolean
  readonly rival: 'undecided' | 'accepted' | 'gone'
  /** İki taraf kabul edince açılan maç. */
  readonly matchId: string | null
}

/** Kullanıcının biten bir maçı. Rakibin kimliği ve e-postası taşınmaz. */
export type PastMatch = {
  readonly id: string
  readonly finishedAt: string
  readonly won: boolean
  readonly kind: WinKind
  readonly points: number
  readonly reason: Ending['reason']
  readonly rival: { readonly name: string; readonly avatar: AvatarId }
}

/** Biten maçların bir sayfası, yeniden eskiye. Toplamlar sayfadan bağımsızdır. `next` sonraki sayfayı açar. */
export type MatchHistory = {
  readonly played: number
  readonly won: number
  readonly matches: readonly PastMatch[]
  readonly next: string | null
}

/** Oyuncunun tek yeri. Süreler sunucunun saatine göredir. */
export type Place =
  | { readonly kind: 'idle' }
  | { readonly kind: 'queue'; readonly waitedMs: number; readonly remainingMs: number }
  /** `id` odanındır, davet kodu değildir ve odaya girmeye yetmez. */
  | { readonly kind: 'room'; readonly id: string; readonly remainingMs: number }
  | { readonly kind: 'match'; readonly id: string }

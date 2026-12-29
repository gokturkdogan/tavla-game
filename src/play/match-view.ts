import type { Action, Color, Dice, GameState, WinKind } from '@/game'
import type { Look, TreatId } from '@/shop'
import type { Points, Score, Scores } from './rewards'

/** Tahta dışı bitiş. `player` kaybeden taraftır, `kind` rakibin kazandığı puanı belirler. */
export type EndEvent = { readonly type: 'resign' | 'timeout'; readonly player: Color; readonly kind: WinKind }
export type MatchEvent = Action | EndEvent
export type Ending = { readonly winner: Color; readonly kind: WinKind; readonly reason: 'board' | EndEvent['type'] }

/** Masada adıyla ve görünüşüyle tanınan oyuncu. */
export type Player = Look & { readonly name: string }
/** Masaya konan ikram. `slot` oyuncunun kendi tarafındaki yeridir. */
export type Treat = { readonly seat: Color; readonly slot: number; readonly item: TreatId }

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
  readonly players: Readonly<Record<Color, Player>>
  /** Koltukların bu maçın kazancı dışındaki genel puanı. Masada `totalPoints` ile görünür. */
  readonly base: Points
  /** Koltukların bu maçta kazandıkları. */
  readonly scores: Scores
  /** Konma sırasıyla. Yalnız artar, maçın sürümünü değiştirmez. */
  readonly treats: readonly Treat[]
}

/**
 * `GET /api/matches/{id}?after=N&ikram=K` yanıtı. Değişiklik yoksa yalnız sürüm ve süre gelir.
 * `treats` masaya yalnız yeni ikram konduysa, `match` olmadan gelir.
 * `events`, N'den sonraki olaylardır. Çok geride kalan ekrana gönderilmez, o son durumu doğrudan gösterir.
 */
export type MatchNews = {
  readonly revision: number
  readonly remainingMs: number | null
  readonly match?: MatchView
  readonly events?: readonly MatchEvent[]
  readonly treats?: readonly Treat[]
  readonly rematch?: Rematch
}

/** İkram siparişinin yanıtı: masadakiler ve oyuncuda kalan altın. */
export type Serving = { readonly treats: readonly Treat[]; readonly gold: number }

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
  readonly rival: Player
  /** Oyuncunun bu maçta kazandığı. Ödüllerden önceki maçlarda ve çok kısa maçta null. */
  readonly earned: Score | null
}

/** Biten maçların bir sayfası, yeniden eskiye. Toplamlar sayfadan bağımsızdır. `next` sonraki sayfayı açar. */
export type MatchHistory = {
  readonly played: number
  readonly won: number
  readonly matches: readonly PastMatch[]
  readonly next: string | null
}

/** Profil kutusunda gösterilen son maç sayısı. */
export const RECENT_MATCHES = 5
/**
 * Masadaki oyuncunun rakibine de açık karnesi. Altın ve ürünler burada yer almaz.
 * `rank` puanı olmayanda null. `recent` son maçlardır, yeniden eskiye, kazanılan true.
 */
export type Standing = { readonly rank: number | null; readonly played: number; readonly won: number; readonly recent: readonly boolean[] }
/** `GET /api/matches/{id}/players` yanıtı. */
export type Standings = Readonly<Record<Color, Standing>>

/** Oyuncunun tek yeri. Süreler sunucunun saatine göredir. */
export type Place =
  | { readonly kind: 'idle' }
  | { readonly kind: 'queue'; readonly waitedMs: number; readonly remainingMs: number }
  /** `id` odanındır, davet kodu değildir ve odaya girmeye yetmez. */
  | { readonly kind: 'room'; readonly id: string; readonly remainingMs: number }
  | { readonly kind: 'match'; readonly id: string }

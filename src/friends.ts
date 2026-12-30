import type { Place, Player, Standings } from './play/match-view'

/** İki oyuncunun arasındaki bağ, soran oyuncunun gözünden. `sent` onun, `received` karşı tarafın bekleyen isteğidir. */
export type Bond = 'none' | 'sent' | 'received' | 'friends'

/** Listede görünen oyuncu. `id` arkadaşlığındır, kullanıcı kimliği ve e-posta taşınmaz. */
export type Friend = Player & { readonly id: string; readonly points: number }

/**
 * Zilin panelindeki bir satır. `request` yanıt bekleyen istek, `accepted` oyuncunun gönderdiği isteğin kabul haberidir.
 * `id` arkadaşlığındır. `fresh` olanlar zilde sayılır: istek yanıtlanana, haber görülene kadar.
 */
export type Alert = Player & { readonly id: string; readonly kind: 'request' | 'accepted'; readonly at: string; readonly fresh: boolean }

/** `PUT /api/bildirimler` yanıtı. Önce yanıt bekleyenler, sonra haberler, ikisi de yeniden eskiye. */
export type Alerts = { readonly alerts: readonly Alert[] }

/** `GET /api/arkadaslar` yanıtı. Arkadaşlar puana, istekler yeniden eskiye sıralıdır. */
export type FriendBook = Alerts & { readonly friends: readonly Friend[]; readonly received: readonly Friend[]; readonly sent: readonly Friend[] }

/** `POST /api/arkadaslar` yanıtı. Karşı tarafın isteği zaten bekliyorsa istek kabul sayılır ve `bond` doğrudan `friends` olur. */
export type FriendAnswer = { readonly bond: Bond; readonly book: FriendBook }

/** `GET /api/lobby` yanıtı. */
export type LobbyNews = Alerts & { readonly place: Place }

/** `GET /api/matches/{id}/players` yanıtı. */
export type Profiles = { readonly standings: Standings; readonly bond: Bond }

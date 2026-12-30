import type { Place, Player, Standing } from './play/match-view'

/** İki oyuncunun arasındaki bağ, soran oyuncunun gözünden. `sent` onun, `received` karşı tarafın bekleyen isteğidir. */
export type Bond = 'none' | 'sent' | 'received' | 'friends'

/** Listede görünen oyuncu. `id` arkadaşlığındır, kullanıcı kimliği ve e-posta taşınmaz. */
export type Friend = Player & { readonly id: string; readonly points: number }

type AlertRow = Player & { readonly id: string; readonly at: string; readonly fresh: boolean }
/** Yanıt bekleyen maç daveti. `id` davet edenin odasınındır, süre sunucunun saatine göredir. */
export type Invite = AlertRow & { readonly kind: 'invite'; readonly remainingMs: number }
/**
 * Zilin panelindeki bir satır. `request` yanıt bekleyen istek, `accepted` oyuncunun gönderdiği isteğin kabul haberidir,
 * ikisinde `id` arkadaşlığındır. `fresh` olanlar zilde sayılır: davet ve istek yanıtlanana, haber görülene kadar.
 */
export type Alert = Invite | (AlertRow & { readonly kind: 'request' | 'accepted' })
/** Zilin satırlarındaki açık maç davetleri. */
export const invitesOf = (alerts: readonly Alert[]): Invite[] => alerts.filter(alert => alert.kind === 'invite')

/** İlk kapanacak davete kalan süre. Zilin satırları o anda yeniden okunur. */
export const inviteLeft = (alerts: readonly Alert[]): number | null => {
  const left = invitesOf(alerts).map(({ remainingMs }) => remainingMs)
  return left.length > 0 ? Math.min(...left) : null
}

/** `PUT /api/bildirimler` yanıtı. Önce maç davetleri, sonra yanıt bekleyen istekler, sonra haberler. Hepsi yeniden eskiye. */
export type Alerts = { readonly alerts: readonly Alert[] }

/** `GET /api/arkadaslar` yanıtı. Arkadaşlar puana, istekler yeniden eskiye sıralıdır. */
export type FriendBook = Alerts & { readonly friends: readonly Friend[]; readonly received: readonly Friend[]; readonly sent: readonly Friend[] }

/** `POST /api/arkadaslar` yanıtı. Karşı tarafın isteği zaten bekliyorsa istek kabul sayılır ve `bond` doğrudan `friends` olur. */
export type FriendAnswer = { readonly bond: Bond; readonly book: FriendBook }

/** `GET /api/lobby` yanıtı. Maç davetini kabul eden veya reddeden istek de bunu döndürür. */
export type LobbyNews = Alerts & { readonly place: Place }

/** `GET /api/oyuncular?ad=` yanıtı. Oyuncunun kendi profilinde `bond` null'dur. */
export type Profile = { readonly player: Player; readonly standing: Standing; readonly bond: Bond | null }

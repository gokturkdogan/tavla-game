import 'server-only'
import { profiles } from '@/server/db/schema'

/** Rakibe de gösterilen sütunlar. Her sorgu görünüşü buradan seçer, kimlik ve e-posta araya karışmaz. */
export const playerColumns = { name: profiles.displayName, avatar: profiles.avatarId, frame: profiles.frameId, effect: profiles.effectId }
/** Pul takımı, zar ve tahta. Yalnız oyuncunun kendi sayfasına ve maçtaki iki kişiye gider. */
export const setColumns = { checkers: profiles.checkersId, dice: profiles.diceId, board: profiles.boardId }

import { getServices } from '@/server/account/services'
import { readPlace } from '@/server/lobby/place'
import { read } from '@/server/page'
import { readGold } from '@/server/shop/store'
import { LobbyEntry } from '@/ui/lobby/lobby-entry'
import type { ReadyMember } from './gate'

/** Oyuncunun yeri sayfayla birlikte gelir, süren maçı olan oyuncu önce “Hemen oyna” görmez. */
export async function Lobby({ member: { userId, profile }, friend }: { member: ReadyMember; friend?: boolean }) {
  const { database, provider } = getServices()
  const [place, gold] = await read(() => Promise.all([readPlace(database, userId), readGold(database, userId)]))
  const { name, avatar, frame, effect } = profile
  return <LobbyEntry player={{ name, avatar, frame, effect }} gold={gold} place={place} live={provider !== null} friend={friend} />
}

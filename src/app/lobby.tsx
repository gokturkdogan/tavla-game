import { getServices } from '@/server/account/services'
import { readPlace } from '@/server/lobby/place'
import { read } from '@/server/page'
import { LobbyEntry } from '@/ui/lobby/lobby-entry'
import type { ReadyMember } from './gate'

/** Oyuncunun yeri sayfayla birlikte gelir, süren maçı olan oyuncu önce “Hemen oyna” görmez. */
export async function Lobby({ member: { userId, profile }, friend }: { member: ReadyMember; friend?: boolean }) {
  const { database, provider } = getServices()
  const place = await read(() => readPlace(database, userId))
  return <LobbyEntry player={{ name: profile.name, avatar: profile.avatar }} place={place} live={provider !== null} friend={friend} />
}

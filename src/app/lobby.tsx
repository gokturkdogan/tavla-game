import { ownAvatars } from '@/avatars'
import { getServices } from '@/server/account/services'
import { readDaily } from '@/server/daily/store'
import { readAlerts } from '@/server/friends/store'
import { readPlace } from '@/server/lobby/place'
import { read } from '@/server/page'
import { readGold, readOwned } from '@/server/shop/store'
import { LobbyEntry } from '@/ui/lobby/lobby-entry'
import type { ReadyMember } from './gate'

/** Oyuncunun yeri sayfayla birlikte gelir, süren maçı olan oyuncu önce “Hemen oyna” görmez. */
export async function Lobby({ member: { userId, profile }, friend }: { member: ReadyMember; friend?: boolean }) {
  const { database, provider, push } = getServices()
  const [place, gold, owned, daily, alerts] = await read(() => Promise.all([readPlace(database, userId), readGold(database, userId), readOwned(database, userId), readDaily(database, userId), readAlerts(database, userId)]))
  const { name, avatar, frame, effect } = profile
  return <LobbyEntry player={{ name, avatar, frame, effect }} avatars={ownAvatars(owned)} gold={gold} daily={daily} place={place} alerts={alerts} live={provider !== null} pushKey={push?.publicKey ?? null} friend={friend} />
}

'use client'

import { use, useState, type ReactNode } from 'react'
import { ownAvatars } from '@/avatars'
import type { Alert } from '@/friends'
import { AlertBell } from '@/ui/alerts/alert-bell'
import type { Failure } from '@/ui/api'
import { FriendScreen, InviteScreen } from '@/ui/lobby/friend-screens'
import { LobbyScreen } from '@/ui/lobby/lobby-screen'
import { OpeningScreen, QueueScreen, RoomScreen } from '@/ui/lobby/wait-screens'

const nothing = () => {}
const player = { name: 'Işıl Щукина', avatar: 'hayalet', frame: 'cerceve-neon', effect: 'isim-pembe' } as const
const account = { player, avatars: ownAvatars([player.avatar]), save: async () => null, signOut: async () => ({ key: 'baglanti' as const }) }
const lobby = { player, account, gold: 12_345, onQuickMatch: nothing, onPlayFriend: nothing, onOpenProfile: nothing } as const

const sender = { name: 'Вера Щеглова-Жук', avatar: 'ejder', frame: 'cerceve-alev', effect: null } as const
const other = { name: 'Çağrı Gümüşoğlu', avatar: 'anka', frame: null, effect: null } as const
/** Önce bekleyen istekler, sonra kabul haberleri. Haberlerin yalnız ilki görülmemiştir. */
const sample = (requests: number, accepted: number, now: number): Alert[] => [
  ...Array.from({ length: requests }, (_, i): Alert => ({ ...(i % 2 ? other : sender), id: `istek-${i}`, kind: 'request', at: new Date(now - (i + 1) * 7 * 60_000).toISOString(), fresh: true })),
  ...Array.from({ length: accepted }, (_, i): Alert => ({ ...(i % 2 ? sender : other), id: `kabul-${i}`, kind: 'accepted', at: new Date(now - (i * 26 + 3) * 3_600_000).toISOString(), fresh: i === 0 })),
]

/** Yalnız geliştirmede açılan lobi ekranları, sunucusuz. `istek` bekleyen arkadaşlık isteği, `kabul` kabul haberi sayısı, `cihaz` telefon bildiriminin açık anahtarıdır. Örnek: /onizleme/lobi?ekran=oda&hata=baglanti */
export default function LobbyPreview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { ekran = 'lobi', hata, istek = '0', kabul = '0', cihaz } = use(searchParams)
  const [failure, setFailure] = useState(hata ? { key: hata } as Failure : null)
  const [alerts, setAlerts] = useState(() => sample(Number(istek), Number(kabul), Date.now()))
  const drop = async (id: string) => {
    if (hata) return { key: hata } as Failure
    setAlerts(now => now.filter(alert => alert.id !== id))
    return null
  }
  const seen = () => setAlerts(now => now.map(alert => (alert.kind === 'accepted' ? { ...alert, fresh: false } : alert)))
  const bell = <AlertBell alerts={alerts} accept={drop} remove={drop} seen={seen} onOpenFriends={nothing} />
  const screens: Record<string, ReactNode> = {
    lobi: <LobbyScreen {...lobby} bell={bell} pushKey={cihaz ?? null} failure={failure} />,
    mac: <LobbyScreen {...lobby} bell={bell} failure={failure} onReturn={nothing} />,
    arama: <QueueScreen waitedMs={72_000} failure={failure} onCancel={nothing} />,
    oda: <RoomScreen code="K7MX3PAT" remainingMs={600_000} failure={failure} onCancel={nothing} onRenew={nothing} />,
    kodsuz: <RoomScreen code={null} remainingMs={600_000} failure={failure} onCancel={nothing} onRenew={nothing} />,
    arkadas: <FriendScreen failure={failure} onFailure={setFailure} onCreate={nothing} onJoin={nothing} onBack={nothing} />,
    davet: <InviteScreen code="K7MX3PAT" failure={failure} onJoin={nothing} onDecline={nothing} />,
    aciliyor: <OpeningScreen />,
  }
  return screens[ekran]
}

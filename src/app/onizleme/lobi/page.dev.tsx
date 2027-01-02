'use client'

import { use, useState, type ReactNode } from 'react'
import { ownAvatars } from '@/avatars'
import { dailyGifts, type Daily } from '@/daily'
import type { Alert } from '@/friends'
import { AlertBell } from '@/ui/alerts/alert-bell'
import { InviteBanner } from '@/ui/alerts/invite-banner'
import { itemIds, type ItemId } from '@/shop'
import type { Failure } from '@/ui/api'
import { DailyChest } from '@/ui/daily/daily-chest'
import { FriendScreen, InviteScreen } from '@/ui/lobby/friend-screens'
import { LobbyScreen } from '@/ui/lobby/lobby-screen'
import { InvitedScreen, OpeningScreen, QueueScreen, RoomScreen } from '@/ui/lobby/wait-screens'

const nothing = () => {}
const player = { name: 'Işıl Щукина', avatar: 'hayalet', frame: 'cerceve-neon', effect: 'isim-pembe' } as const
const account = { player, avatars: ownAvatars([player.avatar]), save: async () => null, signOut: async () => ({ key: 'baglanti' as const }) }
const lobby = { player, account, gold: 12_345, onQuickMatch: nothing, onPractice: nothing, onPlayFriend: nothing, onOpenProfile: nothing } as const

const sender = { name: 'Вера Щеглова-Жук', avatar: 'ejder', frame: 'cerceve-alev', effect: null } as const
const other = { name: 'Çağrı Gümüşoğlu', avatar: 'anka', frame: null, effect: null } as const
/** Önce maç davetleri, sonra bekleyen istekler ve kabul haberleri. Haberlerin yalnız ilki görülmemiştir. */
const sample = (invites: number, requests: number, accepted: number, now: number): Alert[] => [
  ...Array.from({ length: invites }, (_, i): Alert => ({ ...(i % 2 ? other : sender), id: `davet-${i}`, kind: 'invite', at: new Date(now - (i + 1) * 60_000).toISOString(), fresh: true, remainingMs: (4 - i) * 60_000 })),
  ...Array.from({ length: requests }, (_, i): Alert => ({ ...(i % 2 ? other : sender), id: `istek-${i}`, kind: 'request', at: new Date(now - (i + 1) * 7 * 60_000).toISOString(), fresh: true })),
  ...Array.from({ length: accepted }, (_, i): Alert => ({ ...(i % 2 ? sender : other), id: `kabul-${i}`, kind: 'accepted', at: new Date(now - (i * 26 + 3) * 3_600_000).toISOString(), fresh: i === 0 })),
]

/** Sunucusuz sandık: `gun` serinin bugünkü günü, `urun` çıkacak ürün, `alindi` sandığın açılmış hali, `kendi` kutunun kendiliğinden açılması. */
function SampleChest({ gun, urun, alindi, kendi, hata }: Record<string, string | undefined>) {
  const streak = Number(gun)
  const gift = { gold: dailyGifts[(streak - 1) % dailyGifts.length]!.gold, item: itemIds.find(id => id === urun) ?? null as ItemId | null }
  const day = '2026-01-05'
  const daily: Daily = alindi ? { day, streak, gift } : { day, streak: streak - 1, gift: null }
  return (
    <DailyChest
      daily={daily}
      player={player}
      greet={Boolean(kendi)}
      claim={async () => {
        await new Promise(done => setTimeout(done, 400))
        return hata ? { data: {}, failure: { key: hata } as Failure } : { data: { daily: { day, streak, gift } }, failure: null }
      }}
      wear={async () => null}
      onChange={nothing}
    />
  )
}

/** Yalnız geliştirmede açılan lobi ekranları, sunucusuz. `gun` ve arkadaşları için bkz. SampleChest. `cagri` gelen maç daveti, `istek` bekleyen arkadaşlık isteği, `kabul` kabul haberi sayısı, `cihaz` telefon bildiriminin açık anahtarıdır. Örnek: /onizleme/lobi?ekran=oda&hata=baglanti */
export default function LobbyPreview({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { ekran = 'lobi', hata, cagri = '0', istek = '0', kabul = '0', cihaz, gun = '4', urun, alindi, kendi } = use(searchParams)
  const [failure, setFailure] = useState(hata ? { key: hata } as Failure : null)
  const [alerts, setAlerts] = useState(() => sample(Number(cagri), Number(istek), Number(kabul), Date.now()))
  const drop = async (id: string) => {
    if (hata) return { key: hata } as Failure
    setAlerts(now => now.filter(alert => alert.id !== id))
    return null
  }
  const seen = () => setAlerts(now => now.map(alert => (alert.kind === 'accepted' ? { ...alert, fresh: false } : alert)))
  const bell = <AlertBell alerts={alerts} accept={drop} remove={drop} answerInvite={drop} seen={seen} onOpen={nothing} onOpenFriends={nothing} />
  const banner = <InviteBanner alerts={alerts} answer={drop} />
  const daily = <SampleChest gun={gun} urun={urun} alindi={alindi} kendi={kendi} hata={hata} />
  const screens: Record<string, ReactNode> = {
    lobi: <LobbyScreen {...lobby} bell={bell} banner={banner} daily={daily} pushKey={cihaz ?? null} failure={failure} />,
    mac: <LobbyScreen {...lobby} bell={bell} daily={daily} failure={failure} onReturn={nothing} />,
    arama: <QueueScreen banner={banner} waitedMs={72_000} failure={failure} onCancel={nothing} />,
    cagrildi: <InvitedScreen guest={sender} remainingMs={287_000} failure={failure} onCancel={nothing} />,
    oda: <RoomScreen banner={banner} code="K7MX3PAT" remainingMs={600_000} failure={failure} onCancel={nothing} onRenew={nothing} />,
    kodsuz: <RoomScreen code={null} remainingMs={600_000} failure={failure} onCancel={nothing} onRenew={nothing} />,
    arkadas: <FriendScreen failure={failure} onFailure={setFailure} onCreate={nothing} onJoin={nothing} onFriends={nothing} onBack={nothing} />,
    davet: <InviteScreen code="K7MX3PAT" failure={failure} onJoin={nothing} onDecline={nothing} />,
    aciliyor: <OpeningScreen />,
  }
  return screens[ekran]
}

'use client'

import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { ownAvatars } from '@/avatars'
import type { Alert, Friend, FriendBook } from '@/friends'
import type { Player, SeatedPlayer } from '@/play/match-view'
import { nameKey } from '@/profile-name'
import type { ProfileTab } from '@/profile-tabs'
import { itemPrices, plainSets, wearKindOf, type ItemId, type Rank } from '@/shop'
import { AlertBell } from '@/ui/alerts/alert-bell'
import { InviteBanner } from '@/ui/alerts/invite-banner'
import type { Failure } from '@/ui/api'
import { MatchHistory } from '@/ui/match-history'
import { PlayerSheet } from '@/ui/match/player-sheet'
import { playerSource } from '@/ui/match/player-source'
import type { ProfileActions } from '@/ui/profile-form'
import { ProfileScreen } from '@/ui/profile-screen'
import { Friends, type FriendActions } from '@/ui/profile/friends'
import { MyProfile } from '@/ui/profile/my-profile'
import { PushSwitch } from '@/ui/pwa/push'

const newest: Friend = { id: 'yeni', name: 'Yeni Oyuncu', avatar: 'baykus', frame: null, effect: null, points: 0 }
type Lists = Omit<FriendBook, 'alerts'>
const startBook: Lists = {
  received: [{ id: 'g1', name: 'Çağrı Gümüşoğlu', avatar: 'anka', frame: 'cerceve-gokkusagi', effect: 'isim-gokkusagi', points: 12_990 }, { id: 'g2', name: 'Деда', avatar: 'robot', frame: null, effect: null, points: 7_204 }],
  friends: [{ id: 'a1', name: 'Вера Щеглова-Жук', avatar: 'ejder', frame: 'cerceve-alev', effect: 'isim-alev', points: 18_450 }, { id: 'a2', name: 'Şule', avatar: 'nazar', frame: 'cerceve-buz', effect: 'isim-altin', points: 1_265 }],
  sent: [{ id: 'b1', name: 'Ömer Faruk', avatar: 'kaptan', frame: null, effect: null, points: 12 }],
}
const noFriends: Lists = { received: [], friends: [], sent: [] }

const start: SeatedPlayer = { name: 'Işıl Щукина', avatar: 'leylek', frame: null, effect: null, ...plainSets }
const others: readonly Omit<Rank, 'rank' | 'own'>[] = [
  { name: 'Вера Щеглова-Жук', avatar: 'ejder', frame: 'cerceve-alev', effect: 'isim-alev', points: 18_450 },
  { name: 'Çağrı Gümüşoğlu', avatar: 'anka', frame: 'cerceve-gokkusagi', effect: 'isim-gokkusagi', points: 12_990 },
  { name: 'Деда', avatar: 'robot', frame: 'cerceve-neon', effect: 'isim-mavi', points: 7_204 },
  { name: 'Şule', avatar: 'nazar', frame: 'cerceve-buz', effect: 'isim-altin', points: 1_265 },
  { name: 'Ömer Faruk', avatar: 'kaptan', frame: null, effect: null, points: 12 },
]

/** Yalnız geliştirmede açılan profil yerleşimi. Dükkân ve ayarlar sayfanın içinde çalışır, hiçbir şey kaydedilmez. “Alınmış” adı doludur. `?ekran=kur` ilk kurulumdur, `?bolum=` açılan bölümü seçer, `?arkadas=yok` boş listedir, `?cihaz=` telefon bildiriminin açık anahtarıdır, `?cagri=1` gelen maç davetidir. Karne `/api/oyuncular` ucundan okunur, “Деда” maçta sayılır. */
export default function ProfilePreview() {
  const params = useSearchParams()
  const [player, setPlayer] = useState(start)
  const [gold, setGold] = useState(Number(params.get('altin') ?? 620))
  const [owned, setOwned] = useState<readonly ItemId[]>(['hayalet', 'cerceve-pirinc'])
  const [book, setBook] = useState(params.get('arkadas') === 'yok' ? noFriends : startBook)
  const [opened] = useState(() => Date.now())
  const [seen, setSeen] = useState(false)
  const [invited, setInvited] = useState(params.get('cagri') === '1')
  const [shown, setShown] = useState<Player | null>(null)
  const alertOf = (kind: 'request' | 'accepted', fresh: boolean) => ({ id, name, avatar, frame, effect }: Friend, i: number): Alert => ({ id, name, avatar, frame, effect, kind, fresh, at: new Date(opened - (i + 1) * 3_600_000).toISOString() })
  const invites: Alert[] = invited ? [{ ...startBook.friends[0]!, id: 'davet', kind: 'invite', at: new Date(opened - 60_000).toISOString(), fresh: true, remainingMs: 240_000 }] : []
  const alerts = [...invites, ...book.received.map(alertOf('request', true)), ...book.friends.filter(({ id }) => id === 'a2').map(alertOf('accepted', !seen))]
  const without = (id: string): Lists => ({ received: book.received.filter(friend => friend.id !== id), friends: book.friends.filter(friend => friend.id !== id), sent: book.sent.filter(friend => friend.id !== id) })
  const friendActions: FriendActions = {
    ask: async name => {
      if (nameKey(name) === nameKey('Yok')) return { bond: null, failure: { key: 'oyuncuYok' } }
      setBook({ ...book, sent: [{ ...newest, name }, ...book.sent] })
      return { bond: 'sent', failure: null }
    },
    accept: async id => {
      const next = without(id)
      setBook({ ...next, friends: [...next.friends, ...book.received.filter(friend => friend.id === id)] })
      return null
    },
    remove: async id => {
      setBook(without(id))
      return null
    },
  }
  const answerInvite = async () => {
    setInvited(false)
    return null
  }
  const invite = async (name: string): Promise<Failure | null> => {
    if (name === 'Деда') return { key: 'oyuncuMacta' }
    setShown(null)
    return null
  }
  const actions: ProfileActions = {
    save: async ({ name, avatar }) => {
      if (nameKey(name) === nameKey('Alınmış')) return { key: 'adAlinmis' }
      setPlayer({ ...player, name, avatar })
      return null
    },
    signOut: async () => ({ key: 'baglanti' }),
  }
  if (params.get('ekran') === 'kur') return <ProfileScreen initial={{ name: '', avatar: 'leylek' }} {...actions} />
  return (
    <>
      <MyProfile
        account={{ ...actions, player, avatars: ownAvatars(owned) }}
        player={player}
        wallet={{ points: 1_840, gold, doubles: 74, doors: 212, hits: 58, borneOff: 341 }}
        owned={owned}
        ranking={{ top: others.map((row, i) => ({ ...row, rank: i + 1, own: false })), own: { ...player, rank: 34, points: 1_840, own: true } }}
        firstTab={(params.get('bolum') ?? undefined) as ProfileTab | undefined}
        friends={<Friends book={{ ...book, alerts }} {...friendActions} invite={invite} onOpen={setShown} alerts={<PushSwitch pushKey={params.get('cihaz')} />} />}
        requests={book.received.length}
        bell={openFriends => <AlertBell alerts={alerts} accept={friendActions.accept} remove={friendActions.remove} answerInvite={answerInvite} onOpen={setShown} seen={() => setSeen(true)} onOpenFriends={openFriends} />}
        history={<MatchHistory onOpen={setShown} />}
        banner={<InviteBanner alerts={alerts} answer={answerInvite} />}
        onOpen={setShown}
        onBack={() => {}}
        take={async item => {
          if (!owned.includes(item)) {
            if (itemPrices[item] > gold) return { key: 'altinYetmez' }
            setGold(gold - itemPrices[item])
            setOwned([...owned, item])
          }
          setPlayer({ ...player, [wearKindOf(item) ?? 'avatar']: item })
          return null
        }}
        wear={async (kind, item) => {
          setPlayer({ ...player, [kind]: item })
          return null
        }}
      />
      {shown && <PlayerSheet key={shown.name} player={shown} own={shown.name === player.name} source={playerSource(shown.name, () => {})} invite={() => invite(shown.name)} onClose={() => setShown(null)} />}
    </>
  )
}

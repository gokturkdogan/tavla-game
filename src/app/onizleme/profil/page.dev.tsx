'use client'

import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { isSpecialAvatar } from '@/avatars'
import type { Player } from '@/play/match-view'
import { isFrameId, itemPrices, type ItemId, type Rank } from '@/shop'
import { MatchHistory } from '@/ui/match-history'
import { ProfileScreen } from '@/ui/profile-screen'
import { MyProfile, type ProfileTab } from '@/ui/profile/my-profile'

const start: Player = { name: 'Işıl Щукина', avatar: 'leylek', frame: null, effect: null }
const others: readonly Omit<Rank, 'rank' | 'own'>[] = [
  { name: 'Вера Щеглова-Жук', avatar: 'ejder', frame: 'cerceve-alev', effect: 'isim-alev', points: 18_450 },
  { name: 'Çağrı Gümüşoğlu', avatar: 'anka', frame: 'cerceve-gokkusagi', effect: 'isim-gokkusagi', points: 12_990 },
  { name: 'Деда', avatar: 'robot', frame: 'cerceve-neon', effect: 'isim-mavi', points: 7_204 },
  { name: 'Şule', avatar: 'nazar', frame: 'cerceve-buz', effect: 'isim-altin', points: 1_265 },
  { name: 'Ömer Faruk', avatar: 'kaptan', frame: null, effect: null, points: 12 },
]

/** Yalnız geliştirmede açılan profil yerleşimi. Dükkân sayfanın içinde çalışır, hiçbir şey kaydedilmez. `?ekran=kur` ilk kurulumdur, `?bolum=` açılan bölümü seçer. */
export default function ProfilePreview() {
  const params = useSearchParams()
  const [player, setPlayer] = useState(start)
  const [gold, setGold] = useState(Number(params.get('altin') ?? 620))
  const [owned, setOwned] = useState<readonly ItemId[]>(['hayalet', 'cerceve-pirinc'])
  const actions = { save: async () => ({ key: 'adAlinmis' as const }), signOut: async () => ({ key: 'baglanti' as const }) }
  if (params.get('ekran') === 'kur') return <ProfileScreen initial={{ name: '', avatar: 'leylek' }} {...actions} />
  return (
    <MyProfile
      {...actions}
      player={player}
      wallet={{ points: 1_840, gold, doubles: 74, doors: 212, hits: 58, borneOff: 341 }}
      owned={owned}
      ranking={{ top: others.map((row, i) => ({ ...row, rank: i + 1, own: false })), own: { ...player, rank: 34, points: 1_840, own: true } }}
      firstTab={(params.get('bolum') ?? undefined) as ProfileTab | undefined}
      history={<MatchHistory />}
      onBack={() => {}}
      take={async item => {
        if (!owned.includes(item)) {
          if (itemPrices[item] > gold) return { key: 'altinYetmez' }
          setGold(gold - itemPrices[item])
          setOwned([...owned, item])
        }
        setPlayer({ ...player, ...(isSpecialAvatar(item) ? { avatar: item } : isFrameId(item) ? { frame: item } : { effect: item }) })
        return null
      }}
      wear={async (frame, effect) => {
        setPlayer({ ...player, frame, effect })
        return null
      }}
    />
  )
}

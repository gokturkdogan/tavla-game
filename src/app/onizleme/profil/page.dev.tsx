'use client'

import { MatchHistory } from '@/ui/match-history'
import { ProfileScreen } from '@/ui/profile-screen'

/** Yalnız geliştirmede açılan profil yerleşimi. Hiçbir şey kaydedilmez, her kayıt "ad alınmış" döner. */
export default function ProfilePreview() {
  return (
    <ProfileScreen
      initial={{ name: 'Işıl Щукина', avatar: 'leylek' }}
      onBack={() => {}}
      save={async () => ({ key: 'adAlinmis' })}
      signOut={async () => ({ key: 'baglanti' })}
    >
      <MatchHistory />
    </ProfileScreen>
  )
}

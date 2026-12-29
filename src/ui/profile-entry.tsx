'use client'

import { useRouter } from 'next/navigation'
import type { AvatarId } from '@/avatars'
import { send } from './api'
import { MatchHistory } from './match-history'
import { ProfileScreen } from './profile-screen'
import { clearTabStores } from './tab-store'

/** Profil ekranını sunucuya bağlar. `editing` kapalıysa üye ilk kez ad seçiyordur ve aynı adreste kalır. */
export function ProfileEntry({ initial, editing = false }: { initial: { name: string; avatar: AvatarId }; editing?: boolean }) {
  const router = useRouter()
  const leave = () => {
    if (editing) router.replace('/')
    router.refresh()
  }
  return (
    <ProfileScreen
      initial={initial}
      onBack={editing ? () => router.push('/') : undefined}
      save={async ({ name, avatar, locale }) => {
        const failed = await send('PUT', '/api/profil', { ad: name, avatar, dil: locale })
        if (!failed) leave()
        return failed
      }}
      signOut={async () => {
        const failed = await send('DELETE', '/api/oturum')
        if (failed) return failed
        // Sayfa baştan açılır, önceki oyuncunun bellekteki ekranları da gider.
        clearTabStores()
        location.replace('/')
        return null
      }}
    >
      {editing && <MatchHistory />}
    </ProfileScreen>
  )
}

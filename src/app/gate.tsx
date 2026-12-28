import type { ReactNode } from 'react'
import { getMember } from '@/server/account/member'
import type { Profile } from '@/server/account/profile'
import { GuestEntry } from '@/ui/guest-entry'
import { ProfileEntry } from '@/ui/profile-entry'
import { SessionRefresh } from '@/ui/session-refresh'

/** Üyelik isteyen sayfaların kapısı. Giriş ve profil aynı adreste biter, ardından istenen içerik gelir. */
export async function Gate({ children }: { children: (profile: Profile) => ReactNode }) {
  const member = await getMember()
  if (member.status === 'guest') return <GuestEntry />
  return (
    <>
      {member.status === 'new' ? <ProfileEntry initial={{ name: '', avatar: member.suggestedAvatar }} /> : children(member.profile)}
      {member.refresh && <SessionRefresh />}
    </>
  )
}

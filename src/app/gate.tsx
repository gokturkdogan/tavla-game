import type { ReactNode } from 'react'
import { getMember, type Member } from '@/server/account/member'
import { GuestEntry } from '@/ui/guest-entry'
import { ProfileEntry } from '@/ui/profile-entry'
import { SessionRefresh } from '@/ui/session-refresh'

export type ReadyMember = Extract<Member, { status: 'ready' }>

/** Üyelik isteyen sayfaların kapısı. Giriş ve profil aynı adreste biter, ardından istenen içerik gelir. Başka adrese yönlendirme yoktur. */
export async function Gate({ children }: { children: (member: ReadyMember) => ReactNode }) {
  const member = await getMember()
  if (member.status === 'guest') return <GuestEntry />
  return (
    <>
      {member.status === 'new' ? <ProfileEntry initial={{ name: '', avatar: member.suggestedAvatar }} /> : children(member)}
      {member.refresh && <SessionRefresh />}
    </>
  )
}

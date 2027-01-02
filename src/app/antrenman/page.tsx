import { redirect } from 'next/navigation'
import { getServices } from '@/server/account/services'
import { readPlace } from '@/server/lobby/place'
import { read } from '@/server/page'
import { PracticeEntry } from '@/ui/practice/practice-entry'
import { Gate, type ReadyMember } from '../gate'

/** Süren maçı olan oyuncu antrenmana oturamaz, süresi işlerken lobideki “Maça dön” düğmesini görür. */
async function Practice({ member: { userId, profile } }: { member: ReadyMember }) {
  const place = await read(() => readPlace(getServices().database, userId))
  if (place.kind === 'match') redirect('/')
  const { name, avatar, frame, effect, checkers, dice, board } = profile
  return <PracticeEntry player={{ name, avatar, frame, effect, checkers, dice, board }} />
}

export default function Page() {
  return <Gate>{member => <Practice member={member} />}</Gate>
}

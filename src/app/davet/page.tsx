import { InviteCatcher } from '@/ui/lobby/invite-catcher'
import { Gate } from '../gate'
import { Lobby } from '../lobby'

/** Arkadaşla oyun. Davet bağlantısı da buraya gelir, kod adresin `#` sonrasında olduğu için sunucu onu görmez. */
export default function Page() {
  return (
    <>
      <InviteCatcher />
      <Gate>{member => <Lobby member={member} friend />}</Gate>
    </>
  )
}

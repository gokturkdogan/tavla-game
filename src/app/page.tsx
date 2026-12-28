import { Gate } from './gate'
import { Lobby } from './lobby'

export default function Page() {
  return <Gate>{member => <Lobby member={member} />}</Gate>
}

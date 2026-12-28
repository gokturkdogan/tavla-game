import { ProfileEntry } from '@/ui/profile-entry'
import { Gate } from '../gate'

export default function Page() {
  return <Gate>{({ name, avatar }) => <ProfileEntry initial={{ name, avatar }} editing />}</Gate>
}

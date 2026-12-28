import { HomeScreen } from '@/ui/home-screen'
import { Gate } from './gate'

export default function Page() {
  return <Gate>{({ name, avatar }) => <HomeScreen player={{ name, avatar }} />}</Gate>
}

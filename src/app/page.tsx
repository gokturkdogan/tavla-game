import { getRequestLocale } from '@/server/request-locale'
import { HomeScreen } from '@/ui/home-screen'

export default async function Page() {
  return <HomeScreen initialLocale={await getRequestLocale()} />
}

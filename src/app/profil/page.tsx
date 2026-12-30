import { isProfileTab, type ProfileTab } from '@/profile-tabs'
import { getServices } from '@/server/account/services'
import { readBook } from '@/server/friends/store'
import { read } from '@/server/page'
import { readOwned, readRanking, readWallet } from '@/server/shop/store'
import { MyProfileEntry } from '@/ui/profile-entry'
import { Gate, type ReadyMember } from '../gate'

/** `?bolum=` açılacak bölümü seçer, lobideki istek duyurusu arkadaşları açar. */
export default async function Page({ searchParams }: PageProps<'/profil'>) {
  const { bolum } = await searchParams
  return <Gate>{member => <Mine member={member} firstTab={isProfileTab(bolum) ? bolum : 'dukkan'} />}</Gate>
}

async function Mine({ member: { userId, profile: { name, avatar, frame, effect, checkers, dice, board } }, firstTab }: { member: ReadyMember; firstTab: ProfileTab }) {
  const { database, provider, push } = getServices()
  const [wallet, owned, ranking, book] = await read(() => (
    Promise.all([readWallet(database, userId), readOwned(database, userId), readRanking(database, userId), readBook(database, userId)])
  ))
  return <MyProfileEntry player={{ name, avatar, frame, effect, checkers, dice, board }} wallet={wallet} owned={owned} ranking={ranking} book={book} live={provider !== null} pushKey={push?.publicKey ?? null} firstTab={firstTab} />
}

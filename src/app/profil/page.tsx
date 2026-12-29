import { getServices } from '@/server/account/services'
import { read } from '@/server/page'
import { readOwned, readRanking, readWallet } from '@/server/shop/store'
import { MyProfileEntry } from '@/ui/profile-entry'
import { Gate, type ReadyMember } from '../gate'

export default function Page() {
  return <Gate>{member => <Mine member={member} />}</Gate>
}

async function Mine({ member: { userId, profile: { name, avatar, frame, effect, checkers, dice, board } } }: { member: ReadyMember }) {
  const [wallet, owned, ranking] = await read(() => {
    const { database } = getServices()
    return Promise.all([readWallet(database, userId), readOwned(database, userId), readRanking(database, userId)])
  })
  return <MyProfileEntry player={{ name, avatar, frame, effect, checkers, dice, board }} wallet={wallet} owned={owned} ranking={ranking} />
}

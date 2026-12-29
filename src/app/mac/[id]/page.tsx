import { redirect } from 'next/navigation'
import { getServices } from '@/server/account/services'
import { readRematch } from '@/server/lobby/rematch'
import { UUID } from '@/server/match/command'
import { readMatchView, readSeating } from '@/server/match/view'
import { read } from '@/server/page'
import { readGold } from '@/server/shop/store'
import { OnlineMatch } from '@/ui/match/online-match'
import { Gate } from '../../gate'

/** Oyuncu bu maçta değilse veya maç yoksa ikisi ayırt edilmeden lobiye dönülür. */
async function Match({ id, userId }: { id: string; userId: string }) {
  const { database, provider } = getServices()
  const seating = UUID.test(id) && await read(() => readSeating(database, id, userId))
  if (!seating) redirect('/')
  const [match, rematch, gold] = await read(async () => {
    const match = await readMatchView(database, id, seating)
    return [match, match.ending && await readRematch(database, id, seating.seat), await readGold(database, userId)] as const
  })
  return <OnlineMatch key={id} live={provider !== null} initial={match} initialRematch={rematch} initialGold={gold} />
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <Gate>{({ userId }) => <Match id={id} userId={userId} />}</Gate>
}

import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { getPlayers } from '@/server/match/api'

export const GET = (request: Request, { params }: RouteContext<'/api/matches/[id]/players'>) =>
  serve(async () => getPlayers(getServices(), request, (await params).id))

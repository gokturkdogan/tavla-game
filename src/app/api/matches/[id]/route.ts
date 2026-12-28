import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { getMatch } from '@/server/match/api'

export const GET = (request: Request, { params }: RouteContext<'/api/matches/[id]'>) =>
  serve(async () => getMatch(getServices(), request, (await params).id))

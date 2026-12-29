import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { postSay } from '@/server/match/says'

export const POST = (request: Request, { params }: RouteContext<'/api/matches/[id]/says'>) =>
  serve(async () => postSay(getServices(), request, (await params).id))

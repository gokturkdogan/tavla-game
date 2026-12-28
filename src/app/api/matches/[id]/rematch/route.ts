import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { postRematch } from '@/server/match/api'

export const POST = (request: Request, { params }: RouteContext<'/api/matches/[id]/rematch'>) =>
  serve(async () => postRematch(getServices(), request, (await params).id))

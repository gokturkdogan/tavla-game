import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { postTreat } from '@/server/shop/api'

export const POST = (request: Request, { params }: RouteContext<'/api/matches/[id]/treats'>) =>
  serve(async () => postTreat(getServices(), request, (await params).id))

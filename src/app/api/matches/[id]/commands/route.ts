import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { postCommand } from '@/server/match/api'

export const POST = (request: Request, { params }: RouteContext<'/api/matches/[id]/commands'>) =>
  serve(async () => postCommand(getServices(), request, (await params).id))

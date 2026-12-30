import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { postInvite } from '@/server/lobby/api'

export const POST = (request: Request) => serve(async () => postInvite(getServices(), request))

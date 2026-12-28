import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { postJoin } from '@/server/lobby/api'

export const POST = (request: Request) => serve(async () => postJoin(getServices(), request))

import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { postRoom } from '@/server/lobby/api'

export const POST = (request: Request) => serve(async () => postRoom(getServices(), request))

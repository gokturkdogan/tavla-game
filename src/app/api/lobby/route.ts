import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { deletePlace, getLobby } from '@/server/lobby/api'

export const GET = (request: Request) => serve(async () => getLobby(getServices(), request))
export const DELETE = (request: Request) => serve(async () => deletePlace(getServices(), request))

import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { deletePlace, getPlace } from '@/server/lobby/api'

export const GET = (request: Request) => serve(async () => getPlace(getServices(), request))
export const DELETE = (request: Request) => serve(async () => deletePlace(getServices(), request))

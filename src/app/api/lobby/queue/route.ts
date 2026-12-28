import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { postQueue, putQueue } from '@/server/lobby/api'

export const POST = (request: Request) => serve(async () => postQueue(getServices(), request))
export const PUT = (request: Request) => serve(async () => putQueue(getServices(), request))

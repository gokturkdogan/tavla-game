import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { postGrant } from '@/server/live/api'

export const POST = (request: Request) => serve(() => postGrant(getServices(), request))

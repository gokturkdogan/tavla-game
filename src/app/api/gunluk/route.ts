import { getServices } from '@/server/account/services'
import { postDaily } from '@/server/daily/api'
import { serve } from '@/server/http'

export const POST = (request: Request) => serve(async () => postDaily(getServices(), request))

import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { getHistory } from '@/server/match/api'

export const GET = (request: Request) => serve(async () => getHistory(getServices(), request))

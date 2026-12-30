import { getServices } from '@/server/account/services'
import { getPlayer } from '@/server/friends/api'
import { serve } from '@/server/http'

export const GET = (request: Request) => serve(async () => getPlayer(getServices(), request))

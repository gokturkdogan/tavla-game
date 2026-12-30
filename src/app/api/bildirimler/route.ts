import { getServices } from '@/server/account/services'
import { putAlerts } from '@/server/friends/api'
import { serve } from '@/server/http'

export const PUT = (request: Request) => serve(async () => putAlerts(getServices(), request))

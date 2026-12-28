import { saveProfile } from '@/server/account/api'
import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'

export const PUT = (request: Request) => serve(async () => saveProfile(getServices(), request))

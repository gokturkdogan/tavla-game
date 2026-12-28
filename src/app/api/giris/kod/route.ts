import { requestCode } from '@/server/account/api'
import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'

export const POST = (request: Request) => serve(async () => requestCode(getServices(), request))

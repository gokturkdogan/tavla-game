import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { postItem, putLook } from '@/server/shop/api'

export const POST = (request: Request) => serve(async () => postItem(getServices(), request))
export const PUT = (request: Request) => serve(async () => putLook(getServices(), request))

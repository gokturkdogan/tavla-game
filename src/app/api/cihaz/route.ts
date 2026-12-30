import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { deleteDevice, putDevice } from '@/server/push/api'

export const PUT = (request: Request) => serve(async () => putDevice(getServices(), request))
export const DELETE = (request: Request) => serve(async () => deleteDevice(getServices(), request))

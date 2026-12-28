import { refreshSession, signOut } from '@/server/account/api'
import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'

export const POST = (request: Request) => serve(async () => refreshSession(getServices(), request))
export const DELETE = (request: Request) => serve(async () => signOut(getServices(), request))

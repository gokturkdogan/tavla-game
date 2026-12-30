import { getServices } from '@/server/account/services'
import { deleteFriend, putFriend } from '@/server/friends/api'
import { serve } from '@/server/http'

type Context = RouteContext<'/api/arkadaslar/[id]'>

export const PUT = (request: Request, { params }: Context) => serve(async () => putFriend(getServices(), request, (await params).id))
export const DELETE = (request: Request, { params }: Context) => serve(async () => deleteFriend(getServices(), request, (await params).id))

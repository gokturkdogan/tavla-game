import { getServices } from '@/server/account/services'
import { getFriends, postFriend } from '@/server/friends/api'
import { serve } from '@/server/http'

export const GET = (request: Request) => serve(async () => getFriends(getServices(), request))
export const POST = (request: Request) => serve(async () => postFriend(getServices(), request))

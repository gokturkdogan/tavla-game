import { getServices } from '@/server/account/services'
import { serve } from '@/server/http'
import { deleteInvite, putInvite } from '@/server/lobby/api'

type Context = RouteContext<'/api/lobby/invite/[id]'>

export const PUT = (request: Request, { params }: Context) => serve(async () => putInvite(getServices(), request, (await params).id))
export const DELETE = (request: Request, { params }: Context) => serve(async () => deleteInvite(getServices(), request, (await params).id))

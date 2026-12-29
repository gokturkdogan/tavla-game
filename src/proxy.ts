import { NextResponse, type NextRequest } from 'next/server'
import { contentPolicy } from './security'

/** Her sayfaya tek kullanımlık betik izni verir. Next kendi betiklerine bu izni istek başlığındaki kuraldan okuyup ekler. */
export function proxy(request: NextRequest): NextResponse {
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64')
  const policy = contentPolicy({
    scripts: [`nonce-${nonce}`, 'strict-dynamic'],
    live: Boolean(process.env.ABLY_API_KEY?.trim()),
    development: process.env.NODE_ENV === 'development',
  })
  const headers = new Headers(request.headers)
  headers.set('content-security-policy', policy)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set('content-security-policy', policy)
  return response
}

/** Yalnız sayfalar. Dosyalar, API ve kendi kuralını taşıyan çevrimdışı ekran buraya uğramaz. */
export const config = {
  matcher: ['/((?!api/|_next/|avatars/|brand/|icons/|(?:sw\\.js|cevrimdisi|manifest\\.webmanifest|favicon\\.ico|icon\\.svg|apple-icon\\.png)$).*)'],
}

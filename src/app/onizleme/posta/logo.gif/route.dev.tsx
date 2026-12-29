import { readLogo } from '@/server/mail/logo'

/** Yalnız geliştirmede: gerçek postada iletinin içinde giden logo, önizleme çerçevesine buradan gelir. */
export async function GET() {
  const logo = await readLogo()
  return logo ? new Response(new Uint8Array(logo), { headers: { 'content-type': 'image/gif' } }) : new Response(null, { status: 404 })
}

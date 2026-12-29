import { networkInterfaces } from 'node:os'
import type { NextConfig } from 'next'
import { responseHeaders } from './src/security'

const development = process.env.NODE_ENV === 'development'
/** Bu bilgisayarın yerel ağ adresleri. next dev bunlar yazılmazsa telefondan açılan sayfayı engeller. */
const ownAddresses = () => Object.values(networkInterfaces()).flatMap(list => list ?? [])
  .filter(({ family, internal }) => family === 'IPv4' && !internal).map(({ address }) => address)

/** Derlemenin sürümü. Vercel'de commit, yerelde derleme anı. Ortama yazılır, derlemenin alt süreçleri aynı değeri devralır. */
process.env.SEDEF_SURUM ??= process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? Date.now().toString(36)

const nextConfig: NextConfig = {
  env: { SEDEF_SURUM: process.env.SEDEF_SURUM },
  poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: responseHeaders }],
  // E-postaya gömülen logo dosyadan okunur, sunucu paketine açıkça eklenir.
  outputFileTracingIncludes: { '/api/giris/kod': ['./src/server/mail/logo.gif'] },
  // page.dev.tsx önizlemeleri yalnız next dev'de yönlendirilir, üretim derlemesine girmez.
  pageExtensions: development ? ['dev.tsx', 'tsx', 'ts'] : ['tsx', 'ts'],
  ...(development && { allowedDevOrigins: ownAddresses() }),
  // Geliştirici göstergesi önizlemede ikinci bir durum bölgesi açar ve ekran görüntüsüne girer.
  devIndicators: false,
  // Talimatlar yalnız CLAUDE.md'de kalır. İki ayar da kapalı değilse next dev AGENTS.md üretir.
  agentRules: false,
  experimental: { agentUpgrade: false },
}

export default nextConfig

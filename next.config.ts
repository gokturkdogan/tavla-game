import { networkInterfaces } from 'node:os'
import type { NextConfig } from 'next'

const development = process.env.NODE_ENV === 'development'
/** Bu bilgisayarın yerel ağ adresleri. next dev bunlar yazılmazsa telefondan açılan sayfayı engeller. */
const ownAddresses = () => Object.values(networkInterfaces()).flatMap(list => list ?? [])
  .filter(({ family, internal }) => family === 'IPv4' && !internal).map(({ address }) => address)

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // page.dev.tsx önizlemeleri yalnız next dev'de yönlendirilir, üretim derlemesine girmez.
  pageExtensions: development ? ['dev.tsx', 'tsx', 'ts'] : ['tsx', 'ts'],
  ...(development && { allowedDevOrigins: ownAddresses() }),
  // Talimatlar yalnız CLAUDE.md'de kalır. İki ayar da kapalı değilse next dev AGENTS.md üretir.
  agentRules: false,
  experimental: { agentUpgrade: false },
}

export default nextConfig

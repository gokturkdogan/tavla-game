import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // page.dev.tsx önizlemeleri yalnız next dev'de yönlendirilir, üretim derlemesine girmez.
  pageExtensions: process.env.NODE_ENV === 'development' ? ['dev.tsx', 'tsx', 'ts'] : ['tsx', 'ts'],
  // Talimatlar yalnız CLAUDE.md'de kalır. İki ayar da kapalı değilse next dev AGENTS.md üretir.
  agentRules: false,
  experimental: { agentUpgrade: false },
}

export default nextConfig

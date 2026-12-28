import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Talimatlar yalnız CLAUDE.md'de kalır. İki ayar da kapalı değilse next dev AGENTS.md üretir.
  agentRules: false,
  experimental: { agentUpgrade: false },
}

export default nextConfig

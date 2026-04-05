import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Turbopack is enabled via --turbopack flag in dev script
  experimental: {
    // React Compiler is on by default in Next.js 16
  },
}

export default nextConfig

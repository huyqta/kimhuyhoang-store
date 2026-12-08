import type { NextConfig } from 'next'

// ADR 0001: giao diện là file tĩnh, phục vụ bằng Workers Static Assets.
const config: NextConfig = {
  // Không để `next dev` tự chèn nội dung vào AGENTS.md (file luật của dự án).
  agentRules: false,
  experimental: { agentUpgrade: false },
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  transpilePackages: ['@kimhuyhoang/shared'],
}

export default config

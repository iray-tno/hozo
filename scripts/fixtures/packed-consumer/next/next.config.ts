import { withHozo } from '@hozo/next'
import type { NextConfig } from 'next'

// Annotated as `create-next-app` writes it: `next build` type-checks this file.
const nextConfig: NextConfig = { experimental: { cpus: 1 } }

export default withHozo(nextConfig, {
  css: 'src/theme.css',
  content: { exclude: ['check.mjs'] },
})

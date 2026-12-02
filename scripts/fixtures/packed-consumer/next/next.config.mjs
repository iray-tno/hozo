import { withHozo } from '@hozo/next'

export default withHozo(
  { experimental: { cpus: 1 } },
  { css: 'src/theme.css', content: { exclude: ['check.mjs'] } },
)

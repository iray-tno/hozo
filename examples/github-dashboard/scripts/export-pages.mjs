import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('..', import.meta.url))
const require = createRequire(import.meta.url)
const expoCli = require.resolve('expo/bin/cli')
const env = { ...process.env, HOZO_DASHBOARD_PAGES: '1' }

function run(args) {
  const result = spawnSync(process.execPath, args, {
    cwd,
    env,
    stdio: 'inherit',
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}

run([expoCli, 'export', '--platform', 'web', '--max-workers', '1', '--output-dir', 'dist-pages'])
run(['scripts/check-pages.mjs', 'dist-pages'])

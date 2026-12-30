// DIAGNOSTIC for #3215, not for main: the plain Android measurements, in this workflow's emulators.
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync } from 'node:fs'

const before = 'ddd6423ad61ea4410adc89d542357b522cfc1eb0'
const after = 'b1ad59503e5e517b7ce6693a115ad7df5739f674'
const dir = 'scripts/maplibre-android-cover'
const script = process.argv[2] === 'hozo' ? 'ci-cover.sh' : 'ci-upstream.sh'
const { status } = spawnSync(`${dir}/${script}`, [before, after], { stdio: 'inherit' })
mkdirSync('artifacts/android-marker', { recursive: true })
for (const out of ['out-count', 'out-flash']) {
  try {
    cpSync(`${dir}/${out}`, `artifacts/android-marker/${out}`, { recursive: true })
  } catch {}
}
process.exit(status ?? 1)

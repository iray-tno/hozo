// Installs the probe once Android is ready for it.
//
//   node android-install.mjs <apk> <evidence.json>
//
// `sys.boot_completed` arrives while System UI is still starting. If its
// service takes longer than 20 seconds, Android restarts it, and a Home key
// sent meanwhile goes nowhere: the probe then waited for a background event
// that could not come. The showcase met the same boot in #1172 and #1525, so
// this is its wait, not another one.

import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { prepareAndroid } from '../../native-showcase/scripts/android-startup.mjs'

const [apk, evidenceFile] = process.argv.slice(2)
const evidence = {}
try {
  await prepareAndroid(
    {
      read: (args) => execFileSync('adb', args, { timeout: 15_000, maxBuffer: 16 * 1024 * 1024 }),
      install: (timeout) => execFileSync('adb', ['install', '-r', apk], { timeout }),
    },
    evidence,
  )
} finally {
  writeFileSync(evidenceFile, `${JSON.stringify(evidence, null, 2)}\n`)
}
console.log(`Android ready after ${evidence.startup.readinessMs} ms; installed`)

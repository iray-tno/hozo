import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { setTimeout as pause } from 'node:timers/promises'
import { report } from './report.mjs'

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', timeout: 60000 })
adb(
  'install',
  '-r',
  'examples/native-showcase/android/app/build/outputs/apk/release/app-release.apk',
)
adb('shell', 'monkey', '-p', 'dev.hozo.showcase', '1')
// Avoid polling UIAutomator while the benchmark is running. A completed
// sample remains in the tree and can be read without release console logs.
await pause(60000)
for (let i = 0; i < 12; i++) {
  adb('shell', 'uiautomator', 'dump', '/sdcard/screen.xml')
  const tree = adb('shell', 'cat', '/sdcard/screen.xml')
  writeFileSync('artifacts/screen.xml', tree)
  const match = /content-desc="bench:([^"]+)"/.exec(tree)
  if (match) {
    const data = report(JSON.parse(match[1].replaceAll('&quot;', '"')))
    console.log(data.summary)
    writeFileSync('artifacts/android.json', JSON.stringify(data, null, 2))
    break
  }
  if (i === 11) throw new Error('Missing Android measurement')
  await pause(10000)
}

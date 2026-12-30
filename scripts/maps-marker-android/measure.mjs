// DIAGNOSTIC for #3215, not for main.
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as pause } from 'node:timers/promises'
import { PNG } from 'pngjs'

const root = 'artifacts/android-marker'
mkdirSync(root, { recursive: true })
const app = 'dev.hozo.mapsnativeprobe'
const adb = (...args) => execFileSync('adb', args, { timeout: 60000, maxBuffer: 64 * 1024 * 1024 })
const shell = (...args) => adb('shell', ...args).toString()
const colour = (name) => {
  const png = adb('exec-out', 'screencap', '-p')
  const { width, data } = PNG.sync.read(png)
  const at = (1500 * width + 300) * 4
  const rgb = data.subarray(at, at + 3).join(',')
  if (rgb !== '0,255,0') writeFileSync(`${root}/${name}.png`, png)
  return rgb
}
adb('install', '-r', 'examples/maps-native-probe/android/app/build/outputs/apk/release/app-release.apk')
shell('settings', 'put', 'global', 'hide_error_dialogs', '1')
adb('logcat', '-c')
shell('monkey', '-p', app, '1')
const rows = []
const busy = []
try {
  for (let i = 0; i < 240; i++) {
    // The second half with every core of the emulator busy.
    if (i === 180) {
      for (let n = 0; n < 4; n++) busy.push(spawn('adb', ['shell', 'while :; do :; done'], { stdio: 'ignore' }))
    }
    let line
    for (let n = 0; n < 100 && !line; n++) {
      await pause(300)
      line = shell('logcat', '-d', '-v', 'raw', '-s', 'ReactNativeJS:I').split('\n').find((l) => l.includes(`HOZO_COVER ${i} `))
    }
    const row = { i, busy: i >= 180, line: line?.trim() ?? 'never loaded', rgb: colour(`${i}`) }
    if (row.rgb !== '0,255,0') {
      await pause(5000)
      row.later = colour(`${i}-later`)
    }
    rows.push(row)
    console.log(JSON.stringify(row))
    if (!line) {
      writeFileSync(`${root}/${i}-tree.xml`, shell('uiautomator dump /sdcard/t.xml >/dev/null; cat /sdcard/t.xml'))
      break
    }
    shell('input', 'tap', '1010', '225')
  }
} finally {
  for (const child of busy) child.kill()
  writeFileSync(`${root}/rows.json`, JSON.stringify(rows, null, 1))
  writeFileSync(`${root}/logcat.txt`, shell('logcat', '-d', '-t', '3000'))
}
const table = {}
for (const { busy, line, rgb, later } of rows) {
  const variant = line.split(' ')[2]
  const after = (line.split(' ')[3] ?? '').split('style').at(-1).match(/[fF]/g)?.length ?? 0
  const t = (table[`${variant}${busy ? ' busy' : ''}`] ??= { mounts: 0, covered: 0, stillCovered: 0, frames: {} })
  t.mounts++
  if (rgb !== '0,255,0') t.covered++
  if (later && later !== '0,255,0') t.stillCovered++
  t.frames[after] = (t.frames[after] ?? 0) + 1
}
console.log(`SUMMARY ${JSON.stringify(table)}`)

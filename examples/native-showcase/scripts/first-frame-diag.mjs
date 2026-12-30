// DIAGNOSTIC for #3184, not for main.
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as pause } from 'node:timers/promises'
import { PNG } from 'pngjs'
const root = 'artifacts/native-showcase-android-host'
mkdirSync(root, { recursive: true })
const app = 'dev.hozo.showcase'
const adb = (...args) => execFileSync('adb', args, { timeout: 60000, maxBuffer: 128 * 1024 * 1024 })
const count = (image) => {
  let square = 0, teal = 0, black = 0, total = 0
  for (let y = 560; y < 960; y += 4) for (let x = 20; x < 820; x += 4) {
    const at = (y * image.width + x) * 4
    const [r, g, b] = image.data.subarray(at, at + 3)
    total++
    if (r >= 95 && r <= 165 && g >= 105 && g <= 175 && b >= 215) square++
    if (r < 40 && g > 160 && b > 140) teal++
    if (r + g + b === 0) black++
  }
  return { square: square / total, teal: teal / total, black: black / total }
}
adb('install', '-r', 'examples/native-showcase/android/app/build/outputs/apk/release/app-release.apk')
adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1')
adb('logcat', '-G', '16M')
adb('logcat', '-c')
adb('shell', 'monkey', '-p', app, '1')
const lines = []
const log = spawn('adb', ['logcat', '-v', 'raw', '-s', 'ReactNativeJS:I'])
let rest = ''
log.stdout.on('data', (d) => { rest += d; const parts = rest.split('\n'); rest = parts.pop(); lines.push(...parts) })
const busy = []
const rows = []
const ROUNDS = 300
for (let i = 0; i < ROUNDS; i++) {
  if (i === ROUNDS / 2) for (let n = 0; n < 4; n++) busy.push(spawn('adb', ['shell', 'while :; do :; done'], { stdio: 'ignore' }))
  let line
  for (let n = 0; n < 300 && !line; n++) { await pause(100); line = lines.find((l) => l.includes(`HOZO_FRAME ${i} `)) }
  if (!line) { writeFileSync(`${root}/stuck.png`, adb('exec-out', 'screencap', '-p')); console.log(`stuck at ${i}`); break }
  const png = adb('exec-out', 'screencap', '-p')
  const late = lines.some((l) => l.includes(`HOZO_FRAME ${i + 1} `))
  const seen = count(PNG.sync.read(png))
  const what = seen.square > 0.01 ? 'video' : seen.teal > 0.01 ? 'poster' : seen.black > 0.9 ? 'black' : 'other'
  rows.push({ i, busy: i >= ROUNDS / 2, mode: line.trim().split(' ')[2], delay: line.trim().split(' ')[3], variant: line.trim().split(' ').at(-1), what, late, time: new Date().toISOString() })
  if (what !== 'video' || i < 2) { writeFileSync(`${root}/frame-${i}-${what}.png`, png); console.log(JSON.stringify({ ...rows.at(-1), ...seen })) }
}
for (const child of busy) child.kill()
log.kill()
writeFileSync(`${root}/logcat.txt`, adb('logcat', '-d'))
const table = {}
for (const { mode, variant, busy, what } of rows) { const t = (table[`${mode} ${variant}${busy ? ' busy' : ''}`] ??= {}); t[what] = (t[what] ?? 0) + 1 }
const text = adb('logcat', '-d').toString()
console.log(`LOST ${text.match(/queueBuffer failed: -32/g)?.length ?? 0}`)
console.log(`SURFACES ${text.match(/setting surface generation/g)?.length ?? 0}`)
console.log(`SUMMARY ${JSON.stringify(table)}`)
process.exit(0)

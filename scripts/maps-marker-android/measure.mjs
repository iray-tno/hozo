import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as pause } from 'node:timers/promises'

const output = 'artifacts/android-marker'
mkdirSync(output, { recursive: true })
const save = (name, data) => writeFileSync(`${output}/${name}`, data)
const adb = (...args) => execFileSync('adb', args, { timeout: 60000, maxBuffer: 16 * 1024 * 1024 })
const shell = (...args) => adb('shell', ...args).toString()
function capture(name) {
  save(`${name}.png`, adb('exec-out', 'screencap', '-p'))
  shell('uiautomator', 'dump', '/sdcard/tree.xml')
  const tree = shell('cat', '/sdcard/tree.xml')
  save(`${name}.xml`, tree)
  return tree
}

try {
  adb(
    'install',
    '-r',
    'binding/examples/react-native-app/android/app/build/outputs/apk/release/app-release.apk',
  )
  shell('monkey', '-p', 'org.maplibre.reactnative.example', '1')
  let tree
  for (let i = 0; i < 12; i++) {
    await pause(2000)
    tree = capture('loaded')
    if (tree.includes('anchor:')) break
  }
  const anchor = /anchor:(\d+),(\d+),(\d+)/.exec(tree)
  assert.ok(anchor, 'No projected marker position')
  const [, x, y, size] = anchor.map(Number)
  save('views.txt', shell('dumpsys', 'activity', 'top'))
  const results = { anchor: [x, y], size, named: tree.includes('Office pin'), taps: [] }
  let before = []
  for (const [name, dy] of [
    ['center', -Math.round(size / 2)],
    ['anchor', 0],
    ['clear', size * 2],
  ]) {
    shell('input', 'tap', String(x), String(y + dy))
    await pause(1000)
    const after = /events:([a-z,]*)/.exec(capture(name))
    assert.ok(after, 'Lost the event log')
    const events = after[1].split(',').filter(Boolean)
    assert.deepEqual(events.slice(0, before.length), before)
    results.taps.push({ name, point: [x, y + dy], events: events.slice(before.length) })
    before = events
    save('observations.json', JSON.stringify(results, null, 2))
  }
  console.log(JSON.stringify(results))
  // A measurement, not an assertion that the binding handles marker presses.
  assert.deepEqual(results.taps.at(-1).events, ['map'], 'Clear-map control failed')
} finally {
  save('logcat.txt', shell('logcat', '-d', '-t', '1500'))
}

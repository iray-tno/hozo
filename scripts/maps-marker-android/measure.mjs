import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as pause } from 'node:timers/promises'
import { PNG } from 'pngjs'
import { findPin } from './pin.mjs'

const output = 'artifacts/android-marker'
const target = process.argv[2] ?? 'upstream'
assert.ok(['upstream', 'hozo'].includes(target))
const hozo = target === 'hozo'
const project = hozo ? 'examples/maps-native-probe' : 'binding/examples/react-native-app'
const app = hozo ? 'dev.hozo.mapsnativeprobe' : 'org.maplibre.reactnative.example'
mkdirSync(output, { recursive: true })
const save = (name, data) => writeFileSync(`${output}/${name}`, data)
const adb = (...args) => execFileSync('adb', args, { timeout: 60000, maxBuffer: 16 * 1024 * 1024 })
const shell = (...args) => adb('shell', ...args).toString()
function capture(name) {
  const png = adb('exec-out', 'screencap', '-p')
  save(`${name}.png`, png)
  shell('uiautomator', 'dump', '/sdcard/tree.xml')
  const tree = shell('cat', '/sdcard/tree.xml')
  save(`${name}.xml`, tree)
  return { tree, image: PNG.sync.read(png) }
}

try {
  adb('install', '-r', `${project}/android/app/build/outputs/apk/release/app-release.apk`)
  shell('monkey', '-p', app, '1')
  let tree
  let pin
  let projection
  for (let i = 0; i < 12; i++) {
    await pause(2000)
    const frame = capture('loaded')
    tree = frame.tree
    const anchor = /anchor:(\d+),(\d+),(\d+)/.exec(tree)
    if (!anchor) continue
    projection = anchor.slice(1).map(Number)
    pin = findPin(frame.image, projection[2])
    if (pin) break
  }
  assert.ok(pin, 'No fully drawn marker in the screenshot')
  const [x, y] = pin
  const size = projection[2]
  save('views.txt', shell('dumpsys', 'activity', 'top'))
  const results = {
    target,
    anchor: pin,
    projected: projection.slice(0, 2),
    size,
    named: /(?:text|content-desc)="Office pin"/.test(tree),
    listed: /(?:text|content-desc)="Office"/.test(tree),
    mapNamed: /(?:text|content-desc)="Office map"/.test(tree),
    taps: [],
  }
  let before = []
  for (const [name, dy] of [
    ['center', -Math.round(size / 2)],
    ['anchor', 0],
    ['clear', size * 2],
  ]) {
    shell('input', 'tap', String(x), String(y + dy))
    await pause(1000)
    const frame = capture(name)
    assert.deepEqual(findPin(frame.image, size), pin, 'Pin moved during measurement')
    const after = /events:([a-z,]*)/.exec(frame.tree)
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

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as pause } from 'node:timers/promises'
import { PNG } from 'pngjs'
import { findPin } from './pin.mjs'

const root = 'artifacts/android-marker'
const target = process.argv[2] ?? 'upstream'
assert.ok(['upstream', 'hozo'].includes(target))
const hozo = target === 'hozo'
const project = hozo ? 'examples/maps-native-probe' : 'binding/examples/react-native-app'
const app = hozo ? 'dev.hozo.mapsnativeprobe' : 'org.maplibre.reactnative.example'
mkdirSync(root, { recursive: true })
const adb = (...args) => execFileSync('adb', args, { timeout: 60000, maxBuffer: 16 * 1024 * 1024 })
const shell = (...args) => adb('shell', ...args).toString()
async function measure(screen, advance) {
  const output = screen === target ? root : `${root}/${screen}`
  mkdirSync(output, { recursive: true })
  const save = (name, data) => writeFileSync(`${output}/${name}`, data)
  function capture(name) {
    // The words before the picture. The screen gives its anchor only once the
    // map has stopped, so a picture taken after that shows it still. Taken
    // before, it can show the pin on its way (#3210).
    // While an app starts there may be no words to read: uiautomator then writes
    // no file and still exits 0. The old file goes first, so that such a read is
    // empty rather than the last screen's.
    shell('rm', '-f', '/sdcard/tree.xml')
    const said = shell('uiautomator dump /sdcard/tree.xml 2>&1').trim()
    const tree = shell('cat /sdcard/tree.xml 2>/dev/null || true')
    save(`${name}.xml`, tree || said)
    const png = adb('exec-out', 'screencap', '-p')
    save(`${name}.png`, png)
    return { tree, said, image: PNG.sync.read(png) }
  }

  let tree
  let pin
  let projection
  let missing
  for (let i = 0; i < 12; i++) {
    await pause(2000)
    const frame = capture('loaded')
    tree = frame.tree
    const anchor = /text="([a-z-]+) anchor:(\d+),(\d+),(\d+) events:"/.exec(tree)
    missing = `the screen's name, its anchor and an empty event log; it says ${/text="([a-z-]+ (?:anchor:|loading)[^"]*)"/.exec(tree)?.[1] ?? `nothing (${frame.said})`}`
    if (anchor?.[1] !== screen) continue
    projection = anchor.slice(2).map(Number)
    pin = findPin(frame.image, projection[2])
    if (pin) break
    const [x, y] = projection
    const at = ((y - Math.round(projection[2] / 2)) * frame.image.width + x) * 4
    missing = `a whole pin; above its anchor the picture is rgb(${frame.image.data.subarray(at, at + 3).join(',')})`
  }
  assert.ok(pin, `${screen} never showed ${missing}`)
  const [x, y] = pin
  const size = projection[2]
  save('views.txt', shell('dumpsys', 'activity', 'top'))
  const results = {
    target,
    screen,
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
    // findPin returns the first row below the square, not a guaranteed hit.
    ['inside', -2],
    ['anchor', 0],
    ['clear', size * 2],
  ]) {
    shell('input', 'tap', String(x), String(y + dy))
    await pause(1000)
    const frame = capture(name)
    assert.ok(frame.tree, `Could not read the screen after a tap: ${frame.said}`)
    assert.ok(frame.tree.includes(`text="${screen} anchor:`), 'Screen changed during measurement')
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
  if (advance) {
    const button = tree.match(/<node [^>]*content-desc="Next probe"[^>]*>/)?.[0]
    const bounds = button?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)
    assert.ok(bounds, 'No switch to the next probe')
    const [, left, top, right, bottom] = bounds.map(Number)
    shell(
      'input',
      'tap',
      String(Math.round((left + right) / 2)),
      String(Math.round((top + bottom) / 2)),
    )
  }
  return results
}

try {
  adb('install', '-r', `${project}/android/app/build/outputs/apk/release/app-release.apk`)
  // Another app's "isn't responding" dialog would be the window in front, and so
  // the picture and the tree. examples/native-demo/scripts/android-smoke.sh has
  // the whole reason.
  shell('settings', 'put', 'global', 'hide_error_dialogs', '1')
  shell('monkey', '-p', app, '1')
  const screens = hozo
    ? ['hozo', 'passive', 'disabled', 'transparent', 'raw', 'raw-stop', 'popup']
    : ['upstream']
  const results = []
  for (const [index, screen] of screens.entries()) {
    results.push(await measure(screen, index < screens.length - 1))
  }
  if (hozo) {
    const popup = results.at(-1)
    assert.ok(popup.named, 'The control outside Marker must expose its label')
    assert.deepEqual(popup.taps[0].events, ['child'], 'Popup center control failed')
  }
} finally {
  writeFileSync(`${root}/logcat.txt`, shell('logcat', '-d', '-t', '1500'))
}

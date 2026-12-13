// Runs the probe on a booted-or-bootable iOS simulator and records what held
// (docs/measurements/maps-ios.md). Needs a Release build under `ios/build`
// and `idb`. Writes `results.json`, screenshots and accessibility trees, and
// fails when a check does not turn out as expected, in either direction.
//
// node scripts/ios-probe.mjs [output directory]

import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { parseIosNodes } from '../../native-showcase/scripts/ios-evidence.mjs'
import {
  connectIosInput,
  discoverIosDevices,
} from '../../native-showcase/scripts/ios-input-connection.mjs'
import { launchIosApp } from '../../native-showcase/scripts/ios-launch.mjs'
import { selectIosSimulator, waitForIosBoot } from '../../native-showcase/scripts/ios-simulator.mjs'

const APP = 'dev.hozo.mapsnativeprobe'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const output = resolve(process.argv[2] ?? resolve(root, '../../artifacts/maps-ios'))
mkdirSync(output, { recursive: true })

const run = (command, args, timeout = 30_000) =>
  execFileSync(command, args, { timeout, maxBuffer: 16 * 1024 * 1024 })
const simctl = (...args) => run('xcrun', ['simctl', ...args], 120_000)

/** Checks that do not hold yet, and the issue that says why. */
const KNOWN = new Map([
  ['The map view carries its accessibilityLabel', 2743],
  ["The marker's own Pressable is in the tree", 2743],
  ['Every element in the tree has a label', 2743],
  ["A press on the marker does not reach the map's onPress", 2742],
])

const results = []
let udid
let lastTree = '[]'

const idb = (...args) => run('idb', [...args, '--udid', udid])

function nodes() {
  lastTree = idb('ui', 'describe-all', '--api', 'ax', '--nested').toString()
  return parseIosNodes(lastTree)
}

const labelled = (tree, label) => tree.find((node) => node.AXLabel === label)

/** The numbered events on screen, as [number, text]. */
function events(tree = nodes()) {
  const text = tree.map((node) => node.AXLabel ?? '').find((label) => /^\d+ \w/.test(label)) ?? ''
  return text.split('\n').map((line) => {
    const space = line.indexOf(' ')
    return [Number(line.slice(0, space)), line.slice(space + 1)]
  })
}

function geometry(tree = nodes()) {
  const text = tree.map((node) => node.AXLabel ?? '').find((label) => label.startsWith('{"map"'))
  assert.ok(text, 'the probe has not reported where the map drew')
  return JSON.parse(text)
}

async function until(read, description, timeout = 60_000) {
  const deadline = Date.now() + timeout
  let error
  while (Date.now() < deadline) {
    try {
      const value = read()
      if (value) return value
    } catch (caught) {
      error = caught
    }
    await pause(1_000)
  }
  throw new Error(`timed out: ${description}`, { cause: error })
}

function capture(name) {
  simctl('io', udid, 'screenshot', resolve(output, `${name}.png`))
  nodes()
  writeFileSync(resolve(output, `${name}.json`), lastTree)
}

function record(check, holds, observed) {
  results.push({ check, holds: Boolean(holds), issue: KNOWN.get(check), observed })
  console.log(`${holds ? 'HOLDS        ' : 'DOES NOT HOLD'} ${check}: ${JSON.stringify(observed)}`)
}

/** What the app logged because of `act`, once two reads agree. */
async function eventsAfter(act) {
  const before = events().at(-1)?.[0] ?? 0
  act()
  await pause(1_500)
  let seen = events()
  for (let reads = 0; reads < 10; reads += 1) {
    await pause(700)
    const again = events()
    if (again.at(-1)[0] === seen.at(-1)[0]) break
    seen = again
  }
  return seen.filter(([number]) => number > before).map(([, text]) => text)
}

const tapAt = ([x, y]) => idb('ui', 'tap', String(Math.round(x)), String(Math.round(y)))

/** The popup button's gap above its point, and how far off centre it is. */
function popupPlacement() {
  const tree = nodes()
  const button = labelled(tree, 'Open square')
  if (!button) return undefined
  const [left, , right, bottom] = button.rect
  const [x, y] = geometry(tree).popup
  return { gap: y - bottom, offCentre: (left + right) / 2 - x }
}
const placed = (at) => at && Math.abs(at.gap - 8) <= 1.5 && Math.abs(at.offCentre) <= 1.5

const tiles = resolve(output, 'tile-requests.jsonl')
writeFileSync(tiles, '')
const server = spawn(process.execPath, [resolve(root, 'scripts/tile-server.mjs'), tiles], {
  stdio: 'inherit',
})

try {
  const products = resolve(root, 'ios/build/Build/Products/Release-iphonesimulator')
  const binary = resolve(products, 'HozoMapsProbe.app')
  assert.ok(existsSync(resolve(binary, 'main.jsbundle')), `no release build at ${binary}`)

  const device = selectIosSimulator(discoverIosDevices(run).devices, {
    udid: process.env.IOS_UDID,
    name: process.env.IOS_DEVICE,
  })
  udid = device.udid
  if (device.state === 'Shutdown') simctl('boot', udid)
  waitForIosBoot(udid, run)
  simctl('install', udid, binary)
  simctl('privacy', udid, 'grant', 'location', APP)
  simctl('location', udid, 'set', '10,10')
  connectIosInput(udid, run)
  launchIosApp(udid, APP, run)

  await until(() => geometry(), 'the map loads and reports where it drew', 120_000)
  // Tiles, the position and the popup's first projection arrive after that.
  await pause(5_000)
  capture('loaded')

  const tree = nodes()
  const labels = tree.map((node) => node.AXLabel).filter(Boolean)
  const mapLabel = 'Probe map: a blue square with an office pin'
  record('The map view carries its accessibilityLabel', labels.includes(mapLabel), labels)
  for (const [check, label] of [
    ['The list names the feature', 'Square'],
    ['The list names the marker', 'Office'],
    ['The list names the user location', 'Your location'],
    ["The marker's own Pressable is in the tree", 'Office pin'],
    ["The popup's button is in the tree", 'Open square'],
  ]) {
    const node = labelled(tree, label)
    record(check, node, node ? { type: node.type, rect: node.rect } : null)
  }

  const unlabelled = tree
    .filter((node) => !node.AXLabel)
    .map((node) => ({ type: node.type, rect: node.rect }))
  record('Every element in the tree has a label', unlabelled.length === 0, unlabelled)

  // CoreLocation delivers in its own time: in one run the position came after
  // the log had looked settled, and landed among the next press's events.
  simctl('location', udid, 'set', '5,15')
  const arrived = () => events().some(([, text]) => text === 'location 15.00,5.00')
  const moved = await until(arrived, 'the changed position', 30_000).catch(() => false)
  record('A changed position reaches onUpdate', moved, events())

  const onSquare = await eventsAfter(() => tapAt(geometry().square))
  record(
    'A press on the polygon reaches the source with one feature',
    onSquare.includes('source press Square'),
    onSquare,
  )
  record(
    "A press on the polygon also reaches the map's onPress",
    onSquare.some((text) => text.startsWith('map press')),
    onSquare,
  )
  const onMap = await eventsAfter(() => tapAt(geometry().empty))
  record(
    "A press on the empty map reaches the map's onPress only, where it was pressed",
    onMap.length === 1 && /^map press -(19|20|21)\.\d,-(19|20|21)\.\d$/.test(onMap[0]),
    onMap,
  )

  // The pin is 32 points tall, with its bottom at the point. It is pressed
  // twice, because the binding selects an iOS marker on the first press.
  const pin = () => {
    const [x, y] = geometry().office
    return [x, y - 16]
  }
  for (const time of ['first', 'second']) {
    const onPin = await eventsAfter(() => tapAt(pin()))
    record(
      `A press on the marker reaches it, the ${time} time`,
      onPin.some((text) => text === 'marker press office' || text === 'pin pressable'),
      onPin,
    )
    capture(`marker-${time}`)
    if (time === 'second') {
      record(
        "A press on the marker does not reach the map's onPress",
        !onPin.some((text) => text.startsWith('map press')),
        onPin,
      )
    }
  }

  const onPopup = await eventsAfter(() => {
    const [left, top, right, bottom] = labelled(nodes(), 'Open square').rect
    tapAt([(left + right) / 2, (top + bottom) / 2])
  })
  record(
    "A press on the popup's button reaches it, and not the map",
    onPopup.length === 1 && onPopup[0] === 'popup pressed',
    onPopup,
  )

  // By now the log has grown to its full height, which shortened the map.
  let at = popupPlacement()
  record('The popup is at its point after the map is resized', placed(at), at)

  const [mapX, mapY, width, height] = geometry().map
  const from = [mapX + width * 0.7, mapY + height * 0.85].map(Math.round)
  const panned = await eventsAfter(() =>
    idb(
      'ui',
      'swipe',
      ...[from[0], from[1], from[0] - 80, from[1] - 60].map(String),
      '--duration',
      '0.5',
    ),
  )
  record(
    'A pan reaches onRegionDidChange as the user',
    panned.some((text) => /^region zoom .* user true$/.test(text)),
    panned,
  )
  await pause(1_000)
  at = popupPlacement()
  record('The popup is at its point after a pan', placed(at), at)
  capture('panned')

  const requests = readFileSync(tiles, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse)
  const served = requests.filter(({ url }) => /^\/tiles\/\d+\/\d+\/\d+\.png\?key=abc$/.test(url))
  record(
    'Every tile is requested at the rewritten URL, with the parameter',
    requests.length > 0 && served.length === requests.length,
    { requests: requests.length, rewritten: served.length, first: requests[0] },
  )
  record(
    'Every tile request carries the header',
    requests.length > 0 && requests.every(({ probe }) => probe === 'yes'),
    { requests: requests.length, withHeader: requests.filter(({ probe }) => probe).length },
  )

  const surprises = results.filter(({ holds, issue }) => holds === Boolean(issue))
  for (const { check, holds, issue } of surprises) {
    console.error(
      holds
        ? `${check}: now holds. Remove it from KNOWN, and close #${issue} if it was the last.`
        : `${check}: no longer holds.`,
    )
  }
  if (surprises.length > 0) process.exitCode = 1
} catch (error) {
  // What the screen showed is the first question about a harness failure.
  try {
    capture('failed')
  } catch {}
  throw error
} finally {
  server.kill()
  writeFileSync(resolve(output, 'results.json'), `${JSON.stringify(results, null, 2)}\n`)
}

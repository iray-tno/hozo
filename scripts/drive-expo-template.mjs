// Use the Expo template on an Android emulator or an iOS simulator: open it,
// send the empty form, then add a guest.
//
//   node scripts/drive-expo-template.mjs android <app.apk> <evidence directory>
//   node scripts/drive-expo-template.mjs ios <App.app> <evidence directory>
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

/** What `uiautomator dump` wrote, as `{ labels, x, y }` with the centre of each node. */
export function androidNodes(xml) {
  return [...xml.matchAll(/<node\b[^>]*>/g)].flatMap(([node]) => {
    const value = (key) => node.match(new RegExp(` ${key}="([^"]*)"`))?.[1] ?? ''
    const box = value('bounds').match(/\d+/g)?.map(Number)
    if (box?.length !== 4) return []
    return [
      {
        labels: [value('text'), value('content-desc')].filter(Boolean),
        kind: value('class'),
        x: Math.round((box[0] + box[2]) / 2),
        y: Math.round((box[1] + box[3]) / 2),
      },
    ]
  })
}

/** What `idb ui describe-all --nested` printed, in the same shape. */
export function iosNodes(json) {
  const flat = (node) => [node, ...(node.children ?? []).flatMap(flat)]
  return [JSON.parse(json)]
    .flat()
    .flatMap(flat)
    .filter((node) => node.frame)
    .map(({ AXLabel, AXValue, type, frame }) => ({
      labels: [AXLabel, AXValue].filter((label) => typeof label === 'string' && label !== ''),
      kind: type ?? '',
      x: Math.round(frame.x + frame.width / 2),
      y: Math.round(frame.y + frame.height / 2),
    }))
}

const run = (command, args) =>
  execFileSync(command, args.map(String), {
    timeout: 120_000,
    maxBuffer: 32 * 1024 * 1024,
    // A failure's own words go to the log; the error holds them as bytes.
    stdio: ['ignore', 'pipe', 'inherit'],
  })

// What `expo prebuild` makes of the slug for an app with no id of its own. iOS
// keeps the slug's hyphens, so there it is read from the app instead.
const ANDROID_ID = 'com.anonymous.hozoexpostarter'

function android(apk) {
  const adb = (...args) => run('adb', args)
  return {
    start() {
      // The emulator's launcher can stop responding under load, and its dialog
      // then covers the app (see examples/native-demo/scripts/android-smoke.sh).
      adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1')
      adb('install', '-r', apk)
      adb('shell', 'monkey', '-p', ANDROID_ID, '-c', 'android.intent.category.LAUNCHER', '1')
    },
    tree() {
      adb('shell', 'rm', '-f', '/sdcard/hozo.xml')
      adb('shell', 'uiautomator', 'dump', '/sdcard/hozo.xml')
      return adb('exec-out', 'cat', '/sdcard/hozo.xml').toString()
    },
    nodes: androidNodes,
    isField: (node) => node.kind.endsWith('EditText'),
    tap: ({ x, y }) => adb('shell', 'input', 'tap', x, y),
    type: (text) => adb('shell', 'input', 'text', text),
    screenshot: (file) => writeFileSync(file, adb('exec-out', 'screencap', '-p')),
    log: () => adb('logcat', '-d', '-t', '2000'),
  }
}

function ios(app) {
  const id = run('plutil', ['-extract', 'CFBundleIdentifier', 'raw', path.join(app, 'Info.plist')])
    .toString()
    .trim()
  const simctl = (...args) => run('xcrun', ['simctl', ...args])
  const { devices } = JSON.parse(simctl('list', 'devices', 'available', '-j'))
  const device = Object.values(devices)
    .flat()
    .filter(({ name }) => /^iPhone \d+$/.test(name))
    // Each Xcode ships other models, so take the newest plain one it has.
    .sort((a, b) => Number(b.name.slice(7)) - Number(a.name.slice(7)))[0]
  if (!device) throw new Error(`no iPhone simulator in ${JSON.stringify(devices)}`)
  console.log(`using ${device.name}`)
  const { udid } = device
  const idb = (...args) => run('idb', [...args, '--udid', udid])
  return {
    start() {
      if (device.state !== 'Booted') simctl('boot', udid)
      execFileSync('xcrun', ['simctl', 'bootstatus', udid, '-b'], { timeout: 600_000 })
      simctl('install', udid, app)
      simctl('launch', udid, id)
    },
    tree: () => idb('ui', 'describe-all', '--api', 'ax', '--nested').toString(),
    nodes: iosNodes,
    isField: (node) => /TextField/.test(node.kind),
    tap: ({ x, y }) => idb('ui', 'tap', x, y),
    type: (text) => idb('ui', 'text', text),
    screenshot: (file) => simctl('io', udid, 'screenshot', path.resolve(file)),
    log: () =>
      simctl(
        'spawn',
        udid,
        'log',
        'show',
        '--last',
        '5m',
        '--predicate',
        `process == "${path.basename(app, '.app')}"`,
      ),
  }
}

async function main([platform, app, output]) {
  const device = { android, ios }[platform](app)
  mkdirSync(output, { recursive: true })
  let step = 0
  async function see(name, predicate, timeout = 90_000) {
    step += 1
    const until = Date.now() + timeout
    let last
    let error
    while (Date.now() < until) {
      try {
        last = device.tree()
        const found = device.nodes(last).find(predicate)
        if (found) {
          device.screenshot(path.join(output, `${step}-${name}.png`))
          console.log(`PASS: ${name}`)
          return found
        }
      } catch (caught) {
        // The tree cannot be read while the screen is still moving.
        error = caught
      }
      await sleep(1000)
    }
    writeFileSync(path.join(output, `${step}-${name}-missing.txt`), last ?? String(error))
    device.screenshot(path.join(output, `${step}-${name}-missing.png`))
    throw new Error(`${name} did not appear in ${timeout / 1000}s`, { cause: error })
  }
  const labelled = (label) => (node) => node.labels.includes(label)
  // A tap that lands during the screen transition is lost, so look twice.
  async function tap(name, predicate) {
    await see(name, predicate)
    await sleep(1500)
    device.tap(await see(name, predicate))
  }

  try {
    device.start()
    await see('home', labelled('Who is coming?'), 180_000)
    await tap('invite', labelled('Invite a guest'))
    await tap('send-empty', labelled('Send'))
    await see('error', labelled('Enter an email address.'))
    await tap('email', device.isField)
    await sleep(1500)
    device.type('ada@example.com')
    await see('typed', (node) => device.isField(node) && node.labels.includes('ada@example.com'))
    await tap('send', labelled('Send'))
    await see('home-again', labelled('Who is coming?'))
    await see('guest', labelled('ada@example.com'))
  } finally {
    writeFileSync(path.join(output, 'device.log'), device.log())
  }
}

if (import.meta.filename === process.argv[1]) await main(process.argv.slice(2))

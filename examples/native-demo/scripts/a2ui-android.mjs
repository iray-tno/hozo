// Throwaway (#2251): uses the A2UI spike on an emulator with real touches.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const OUT = 'a2ui-android'
mkdirSync(OUT, { recursive: true })
const adb = (...args) => execFileSync('adb', args.map(String), { timeout: 60000, maxBuffer: 1 << 28 })
const attr = (tag, name) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1] ?? ''

function dump() {
  try {
    adb('shell', 'rm', '-f', '/sdcard/ui.xml')
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml')
    const xml = adb('exec-out', 'cat', '/sdcard/ui.xml').toString()
    return [...xml.matchAll(/<node [^>]*>/g)].map(([tag]) => ({
      text: attr(tag, 'text'),
      desc: attr(tag, 'content-desc'),
      type: attr(tag, 'class').replace('android.widget.', '').replace('android.view.', ''),
      enabled: attr(tag, 'enabled') === 'true',
      checked: attr(tag, 'checked') === 'true',
      clickable: attr(tag, 'clickable') === 'true',
      bounds: attr(tag, 'bounds').match(/\d+/g)?.map(Number) ?? [],
    }))
  } catch {
    return []
  }
}
const print = (nodes) => {
  for (const n of nodes)
    if (n.text || n.desc || n.clickable)
      console.log(
        `    ${n.type} text=${JSON.stringify(n.text)} desc=${JSON.stringify(n.desc)} enabled=${n.enabled} checked=${n.checked} clickable=${n.clickable} [${n.bounds}]`,
      )
}
const shot = (name) => writeFileSync(`${OUT}/${name}.png`, adb('exec-out', 'screencap', '-p'))
const has = (n, label) => n.text === label || n.desc === label
// The outermost match that takes a press, or the text itself.
const find = (nodes, label) =>
  nodes.find((n) => has(n, label) && n.clickable) ?? nodes.find((n) => has(n, label))

let failed = 0
async function step(name, ok, timeout = 25000) {
  const until = Date.now() + timeout
  let nodes = []
  do {
    nodes = dump()
    if (nodes.length && ok(nodes)) {
      console.log(`PASS: ${name}`)
      print(nodes)
      shot(name.replaceAll(' ', '-'))
      return nodes
    }
    await sleep(500)
  } while (Date.now() < until)
  failed++
  console.log(`FAIL: ${name}`)
  print(nodes)
  shot(`FAILED-${name.replaceAll(' ', '-')}`)
  return nodes
}
const tapNode = (n) => {
  const [x1, y1, x2, y2] = n.bounds
  adb('shell', 'input', 'tap', (x1 + x2) >> 1, (y1 + y2) >> 1)
}
const tap = (nodes, label) => {
  const n = find(nodes, label)
  if (!n) return console.log(`  cannot tap ${label}: not on screen`)
  tapNode(n)
}
const log = () => adb('logcat', '-d', '-v', 'brief').toString()
const actions = () => [...log().matchAll(/\[a2ui\] action (\{.*\})/g)].map((m) => JSON.parse(m[1]).action)

const APPROVE = 'Approve release 0.5.2 for production'
try {
  adb('install', '-r', 'examples/native-demo/android/app/build/outputs/apk/release/app-release.apk')
  adb('logcat', '-c')
  adb('shell', 'am', 'start', '-W', '-n', 'com.hozonativedemo/.MainActivity')

  let ui = await step(
    'first screen with approve locked',
    (n) => find(n, 'Release 0.5.2 Ready Check') && find(n, APPROVE)?.enabled === false,
    90000,
  )
  tap(ui, 'Rollback')
  ui = await step(
    'agent update unlocks approve',
    (n) => find(n, 'browser-audit: passed') && find(n, APPROVE)?.enabled === true,
  )
  tap(ui, APPROVE)
  ui = await step('agent replaces the screen with a form', (n) => find(n, 'Request rollback'))
  tap(ui, 'Request rollback')
  ui = await step('rejection shows on the field', (n) => find(n, 'Say which incident this is for.'))
  const input = ui.find((n) => n.type === 'EditText')
  if (input) tapNode(input)
  await sleep(1500)
  adb('shell', 'input', 'text', 'INC-42')
  ui = await step('typed text stays in the field', (n) => n.some((x) => x.type === 'EditText' && x.text === 'INC-42'))
  adb('shell', 'input', 'keyevent', '4')
  await sleep(1500)
  ui = dump()
  tap(ui, 'Web')
  await sleep(800)
  tap(ui, 'Tonight')
  ui = await step(
    'checkbox and radio report their state',
    (n) => n.some((x) => has(x, 'Web') && x.checked) && n.some((x) => has(x, 'Tonight') && x.checked),
  )
  tap(ui, 'Request rollback')
  await sleep(2000)
  const last = actions().at(-1)
  console.log(`last action: ${JSON.stringify(last)}`)
  const expected = JSON.stringify({
    reason: 'INC-42',
    targets: [
      { name: 'Web', selected: true },
      { name: 'Android', selected: true },
    ],
    when: 'tonight',
  })
  const right = JSON.stringify(last?.context) === expected
  if (!right) failed++
  console.log(`${right ? 'PASS' : 'FAIL'}: the submitted values reach the agent`)

  // Each control alone, so one that stops the app does not hide the others.
  const texts = { TextField: 'Reason', CheckBox: 'Web', RadioGroup: 'Tonight' }
  for (const [name, text] of Object.entries(texts)) {
    adb('shell', 'am', 'force-stop', 'com.hozonativedemo')
    adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', `a2ui://form/${name}`, '-n', 'com.hozonativedemo/.MainActivity')
    await step(`${name} alone`, (n) => find(n, text), 20000)
  }
} finally {
  const text = log()
  writeFileSync(`${OUT}/logcat.txt`, text)
  console.log(`CRASHES
${adb('logcat', '-d', '-b', 'crash', '-v', 'brief').toString().slice(0, 12000)}`)
  console.log(
    text
      .split('\n')
      .filter((l) => /ReactNative|FATAL|a2ui|^[EF][/]/.test(l) && !/AndroidRuntime.*(RuntimeInit|uiautomator)/.test(l))
      .slice(0, 200)
      .join('\n'),
  )
}
process.exitCode = failed ? 1 : 0

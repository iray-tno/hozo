#!/usr/bin/env node
// Reorders a SortableList with TalkBack on, the way its user does: by the
// actions on the handle that has the focus (#2729).
//
// Tab cannot choose an action, and TalkBack's own actions menu answers no
// key or swipe sent from outside (see `android-talkback.sh`). So the action
// driver in `speech-log/`, a second accessibility service beside TalkBack,
// does what choosing from that menu does: it performs the action on the
// focused node. What TalkBack says goes to the log through the speech
// engine, and the driver reports where the focus is afterwards.
//
// Needs an image with TalkBack and the speech-log APK built, and builds the
// `sortable.js` entry itself, with the emulator already up. Writes
// `talkback-sortable.json` and a screenshot whichever way it ends.

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import {
  checkSteps,
  crossedWindow,
  dragCoordinates,
  focusedRow,
  keyDelivery,
  readSteps,
  windowSteps,
} from './sortable-speech.mjs'
import { FIRST, MOVES } from './sortable-steps.mjs'

const demo = resolve(import.meta.dirname, '..')
const app = 'com.hozonativedemo'
const speech = 'dev.hozo.speechlog'
const talkback = 'com.google.android.marvin.talkback'
const services = `${talkback}/${talkback}.TalkBackService:${speech}/.AccessibilityActionService`

const adb = (...args) =>
  execFileSync('adb', args, { maxBuffer: 64 * 1024 * 1024, timeout: 120_000 }).toString()
/** One command line for the device's own shell, quoted there. */
const shell = (line) => adb('shell', line)
const quote = (text) => `'${text.replaceAll("'", "'\\''")}'`
const log = () =>
  adb(
    ...['logcat', '-d', '-v', 'epoch', '-s'],
    ...['HozoStep:I', 'HozoSpeech:I', 'HozoA11yDriver:I', 'ReactNativeJS:I', 'HozoKey:I'],
  ).replaceAll('\r', '')

/** Wait until nothing has been logged for three seconds. */
async function settle() {
  let before = -1
  let quiet = 0
  for (let second = 0; second < 25 && quiet < 3; second++) {
    await sleep(1000)
    const now = log().length
    quiet = now === before ? quiet + 1 : 0
    before = now
  }
}

async function until(what, test, seconds = 40) {
  for (let second = 0; second < seconds; second++) {
    if (test()) return
    await sleep(1000)
  }
  throw new Error(`${what} did not happen within ${seconds} seconds`)
}

const drive = (extra, value) =>
  shell(`am broadcast -a ${speech}.DRIVE -p ${speech} --es ${extra} ${quote(value)}`)

async function step(name, act) {
  shell(`log -t HozoStep ${quote(name)}`)
  act()
  await settle()
  drive('report', 'focus')
  await sleep(500)
}

const expected = [
  { step: 'focus Alpha', focus: 'Move Alpha', actions: FIRST, said: ['Move Alpha'] },
  {
    step: 'focus Pinned',
    focus: 'Move Pinned',
    enabled: false,
    actions: [],
    said: ['Move Pinned'],
  },
  { step: 'focus Alpha again', focus: 'Move Alpha', actions: FIRST },
  ...MOVES,
]

const built = (directory) => {
  const at = resolve(demo, directory)
  const apk = existsSync(at) && readdirSync(at).find((file) => file.endsWith('.apk'))
  if (!apk) throw new Error(`no APK in ${at}`)
  return resolve(at, apk)
}

async function launchWindow(keys = false, route = false, target = 'window') {
  shell(`am force-stop ${app}`)
  shell(
    `am start -W -a android.intent.action.VIEW -d hozonativedemo://census/${target} -n ${app}/.MainActivity --ez hozoSortableKeys ${keys} --ez hozoRouteMove ${route}`,
  )
  await until(target, () => {
    const order = readSteps(log()).at(-1)?.order
    return target === 'slider' ? order?.value === 50 : order?.count === 1000
  })
}

function inputFocus() {
  shell('uiautomator dump /sdcard/hozo-focus.xml')
  return focusedRow(shell('cat /sdcard/hozo-focus.xml'))
}

// JS delivery is the measurement. Native receipt on the focused handle
// is the positive control, independent of the RN feature flag.
const keys = []
async function focusHandle(name, route, target = 'window') {
  shell(`log -t HozoStep keys-launch-${name}`)
  await launchWindow(true, route, target)
  let row = inputFocus()
  for (let i = 0; row === null && i < 4; i++) {
    shell('input keyevent KEYCODE_TAB')
    row = inputFocus()
  }
  if (row === null) throw new Error(`no ${target} handle has Android input focus`)
  return row
}

const altDown = 'input keycombination KEYCODE_ALT_LEFT KEYCODE_DPAD_DOWN'
async function probeSlider() {
  for (const routed of [false, true]) {
    const before = await focusHandle(`volume-${routed}`, routed, 'slider')
    if (before !== 'slider') throw new Error('wrong slider focus target')
    const marker = `volume-down-${routed}`
    shell(`log -t HozoStep ${marker}`)
    shell('input keyevent KEYCODE_DPAD_DOWN')
    await settle()
    const after = inputFocus()
    const trace = log()
    const delivery = keyDelivery(trace.split(marker).at(-1), false, before)
    const value = readSteps(trace).at(-1)?.order?.value ?? null
    keys.push({ before, after, routed, initial: 50, committed: value, ...delivery })
    if (!delivery.android || (routed && (value !== 49 || after !== before))) {
      throw new Error(`slider probe: ${JSON.stringify(keys.at(-1))}`)
    }
  }
}

async function probeKeys() {
  for (const alt of [true, false]) {
    // Alt+Down can scroll to the end of a ScrollView. Do not let it
    // choose the subsequent plain arrow's target.
    const row = await focusHandle(alt, false)
    shell(`log -t HozoStep arrow-alt-${alt}`)
    shell(alt ? altDown : 'input keyevent KEYCODE_DPAD_DOWN')
    const after = inputFocus()
    await settle()
    const trace = log().split(`arrow-alt-${alt}`).at(-1)
    const delivery = keyDelivery(trace, alt, row)
    keys.push({ alt, before: row, after, ...delivery })
    console.log('ArrowDown', keys.at(-1))
    if (!delivery.android) throw new Error(`no Android ArrowDown on row ${row} (alt=${alt})`)
  }

  // Never refocus between steps. A lost input focus must not be mistaken
  // for success just because the data moved or TalkBack found the item.
  const row = await focusHandle('routed', true)
  if (row !== '0') throw new Error(`expected first handle, got row ${row}`)
  for (let index = 1; index <= 7; index++) {
    shell(`log -t HozoStep routed-${index}`)
    shell(altDown)
    await until(`commit at index ${index}`, () => readSteps(log()).at(-1)?.order, 8)
    const after = inputFocus()
    const order = readSteps(log()).at(-1)?.order
    keys.push({ routed: true, before: row, after, order })
    if (after !== row || order?.zero !== index || order?.count !== 1000) {
      throw new Error(`routed Alt+Down ${index}: focus=${after} order=${JSON.stringify(order)}`)
    }
  }
}

const problems = []
try {
  execFileSync(
    './gradlew',
    [
      ...['assembleRelease', '-PreactNativeArchitectures=x86_64'],
      ...['-PhozoEntryFile=sortable.js', '--no-daemon', '--quiet'],
    ],
    { cwd: resolve(demo, 'android'), stdio: 'inherit' },
  )
  adb('install', '-r', built('speech-log/build/outputs/apk/debug'))
  adb('install', '-r', built('android/app/build/outputs/apk/release'))
  shell(`settings put secure tts_default_synth ${speech}`)
  // TalkBack asks for this on its first start, over the app.
  shell(`pm grant ${talkback} android.permission.POST_NOTIFICATIONS || true`)
  shell(`am force-stop ${app}`)
  adb('logcat', '-c')
  shell(`am start -W -n ${app}/.MainActivity`)
  await until('the first render', () => log().includes('[hozo-sortable]'))
  // Off first: turned on already, they would not say or log anything new.
  shell('settings put secure enabled_accessibility_services none')
  await sleep(2000)
  shell(`settings put secure enabled_accessibility_services ${quote(services)}`)
  shell('settings put secure accessibility_enabled 1')
  await until('TalkBack speaking', () => log().includes('HozoSpeech'))
  await until('the action driver binding', () => /HozoA11yDriver\s*: ready/.test(log()))
  await settle()

  for (const { step: name } of expected) {
    const row = /^focus (\w+)/.exec(name)?.[1]
    await step(name, () => (row ? drive('focus', `Move ${row}`) : drive('act', name)))
  }

  shell('log -t HozoStep window-launch')
  await launchWindow()
  await settle()
  for (const { step: name } of windowSteps) {
    await step(name, () =>
      name === 'window focus'
        ? drive('focus', 'Move Row 0')
        : drive('act', name.slice('window '.length)),
    )
  }

  // Touch exploration would consume this swipe. Restart at offset zero,
  // with no previous scroll or pending action to account for the move.
  shell('log -t HozoStep touch-launch')
  shell('settings put secure enabled_accessibility_services none')
  await sleep(2000)
  await launchWindow()
  shell('uiautomator dump /sdcard/hozo-window.xml')
  const points = dragCoordinates(shell('cat /sdcard/hozo-window.xml'))
  shell('log -t HozoStep drag')
  shell(`input swipe ${points.join(' ')} 4500`)
  await until('a committed drag', () => readSteps(log()).at(-1)?.order, 10)
  shell('uiautomator dump /sdcard/hozo-dropped.xml')
  const after = shell('cat /sdcard/hozo-dropped.xml')
  if (!after.includes('content-desc="Move Row 0"') || after.includes('content-desc="Move Row 1"')) {
    problems.push('expected the dragged handle in view and the new first row off screen')
  }
  await probeKeys()
  await probeSlider()
} catch (error) {
  problems.push(error.message)
} finally {
  const steps = readSteps(log())
  problems.push(...checkSteps(steps, [...expected, ...windowSteps]))
  const drag = steps.find(({ step }) => step === 'drag')
  if (!crossedWindow(drag?.order))
    problems.push(`drag did not cross the window: ${JSON.stringify(drag?.order)}`)
  writeFileSync('talkback-sortable.json', `${JSON.stringify({ steps, keys, problems }, null, 2)}\n`)
  try {
    writeFileSync(
      'talkback-sortable.png',
      execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024 }),
    )
  } catch {}
  for (const { step: name, said, focus } of steps) {
    console.log(`${name}: ${said.join(' | ') || '(silent)'}`)
    console.log(
      focus
        ? `  on "${focus.label}"${focus.enabled ? '' : ', disabled'}: ${focus.actions.join(', ') || 'no actions'}`
        : '  the focus is on nothing',
    )
  }
}
for (const problem of problems) console.log(`::error::${problem}`)
process.exitCode = problems.length > 0 ? 1 : 0

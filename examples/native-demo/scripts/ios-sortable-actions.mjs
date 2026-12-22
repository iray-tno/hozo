#!/usr/bin/env node
// Reorders a SortableList on an iOS simulator by its handles' actions, and
// checks what VoiceOver would have been offered and told (#2729).
//
// VoiceOver itself does not run there. `ios-accessibility-probe.m`, loaded
// into the app at launch, performs the actions UIKit would hand it and
// records the announcements and focus moves the app asks for. How VoiceOver
// speaks them, and whether it goes where it is asked, needs a device.
//
// The app built for the checks before this one is rebuilt from the
// `sortable.js` entry, so run it after every step that reads the acceptance
// app. Writes `ios-sortable.json` and `ios-sortable.png` whichever way it
// ends.

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { readProbe } from './ios-sortable-probe.mjs'
import { checkSteps } from './sortable-speech.mjs'
import { FIRST, MOVES } from './sortable-steps.mjs'

const here = import.meta.dirname
const ios = resolve(here, '../ios')
const bundleId = 'com.hozonativedemo'
const udid = process.env.IOS_UDID
if (!udid) throw new Error('ios-smoke.sh exports IOS_UDID; run it first')

const run = (command, args, options = {}) =>
  execFileSync(command, args, { maxBuffer: 256 * 1024 * 1024, ...options }).toString()
const simctl = (args, options) => run('xcrun', ['simctl', ...args], options)

const expected = [
  { step: 'start: Move Alpha', focus: 'Move Alpha', actions: FIRST },
  { step: 'start: Move Pinned', focus: 'Move Pinned', enabled: false, actions: [] },
  ...MOVES,
]

const out = join(tmpdir(), 'hozo-ios-sortable.jsonl')
const recorded = () => (existsSync(out) ? readFileSync(out, 'utf8') : '')
let problems = []
try {
  try {
    run('xcodebuild', [
      ...['-workspace', join(ios, 'HozoNativeDemo.xcworkspace'), '-scheme', 'HozoNativeDemo'],
      ...['-configuration', 'Release', '-sdk', 'iphonesimulator'],
      ...['-derivedDataPath', join(ios, 'build')],
      ...['CODE_SIGNING_ALLOWED=NO', 'ENTRY_FILE=sortable.js', 'build'],
    ])
  } catch (error) {
    console.log(String(error.stdout).split('\n').slice(-60).join('\n'))
    throw new Error('the sortable entry did not build for iOS')
  }
  const app = join(ios, 'build/Build/Products/Release-iphonesimulator/HozoNativeDemo.app')
  // Hermes bytecode keeps its strings: this says the entry was taken.
  if (!readFileSync(join(app, 'main.jsbundle')).includes('hozo-sortable'))
    throw new Error('the rebuilt bundle has no SortableScreen: ENTRY_FILE was not used')

  const probe = join(tmpdir(), 'hozo-ios-accessibility-probe.dylib')
  run('xcrun', [
    ...['-sdk', 'iphonesimulator', 'clang', '-arch', process.arch === 'x64' ? 'x86_64' : 'arm64'],
    ...['-mios-simulator-version-min=15.1', '-dynamiclib', '-fobjc-arc', '-Wall', '-Werror'],
    ...['-framework', 'UIKit', '-framework', 'Foundation'],
    ...[join(here, 'ios-accessibility-probe.m'), '-o', probe],
  ])

  rmSync(out, { force: true })
  try {
    simctl(['terminate', udid, bundleId], { stdio: 'pipe' })
  } catch {}
  simctl(['install', udid, app])
  simctl(['launch', udid, bundleId], {
    env: {
      ...process.env,
      SIMCTL_CHILD_DYLD_INSERT_LIBRARIES: probe,
      SIMCTL_CHILD_HOZO_PROBE_OUT: out,
      SIMCTL_CHILD_HOZO_PROBE_TARGET: 'Move Alpha',
      SIMCTL_CHILD_HOZO_PROBE_ACTIONS: MOVES.map(({ step }) => step).join('\n'),
    },
  })
  for (let second = 0; second < 120 && !recorded().includes('"done"'); second++) await sleep(1000)
  if (!recorded()) throw new Error('the probe wrote nothing: it was not loaded, or the app died')
  if (!recorded().includes('"done"')) throw new Error('the probe did not finish: the app died')
} catch (error) {
  problems.push(error.message)
} finally {
  const { steps, raw } = readProbe(recorded())
  if (problems.length === 0) problems = checkSteps(steps, expected)
  writeFileSync('ios-sortable.json', `${JSON.stringify({ steps, problems, raw }, null, 2)}\n`)
  try {
    simctl(['io', udid, 'screenshot', 'ios-sortable.png'], { stdio: 'pipe' })
    simctl(['terminate', udid, bundleId], { stdio: 'pipe' })
  } catch {}
  for (const { step, posted, focus } of steps) {
    console.log(`${step}: ${posted.join(' | ') || '(nothing posted)'}`)
    console.log(
      focus
        ? `  on "${focus.label}"${focus.enabled ? '' : ', disabled'}: ${focus.actions.join(', ') || 'no actions'}`
        : '  the focus is on nothing',
    )
  }
}
for (const problem of problems) console.log(`::error::${problem}`)
process.exitCode = problems.length > 0 ? 1 : 0

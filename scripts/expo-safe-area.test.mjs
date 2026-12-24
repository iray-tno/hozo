import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { expectedMeasurements, readMeasurements, safeAreaProblems } from './expo-safe-area.mjs'
import { deviceHome, EXPO_TEMPLATE } from './packed-expo.mjs'

const device = { rtl: 'false', root: [402, 874], insets: [62, 0, 34, 0] }
const good = (platform, rtl) => ({
  ...device,
  rtl: String(rtl),
  ...Object.fromEntries(
    Object.entries(expectedMeasurements({ ...device, platform, rtl })).map(([name, box]) => [
      name,
      box.map((value) => value ?? 7),
    ]),
  ),
})

test('the line the screen shows is read by name', () => {
  assert.deepEqual(readMeasurements('measured rtl=true root=402,874 pt-safe=62,0,0,0.5'), {
    rtl: 'true',
    root: [402, 874],
    'pt-safe': [62, 0, 0, 0.5],
  })
  assert.equal(readMeasurements('Send'), undefined)
})

test('what every class should measure passes, on both platforms and in both directions', () => {
  for (const platform of ['ios', 'android'])
    for (const rtl of [false, true])
      assert.deepEqual(safeAreaProblems(platform, rtl, good(platform, rtl)), [])
})

test('a class that did nothing, the other platform and the other direction are problems', () => {
  assert.deepEqual(
    safeAreaProblems('ios', false, { ...good('ios', false), 'pt-safe': [0, 0, 0, 0] }),
    ['pt-safe is 0,0,0,0, not 62,0,0,0'],
  )
  assert.equal(safeAreaProblems('android', false, good('ios', false)).length, 2)
  assert.equal(safeAreaProblems('ios', true, { ...good('ios', false), rtl: 'true' }).length, 5)
  const { 'mt-safe': _, ...missing } = good('ios', false)
  assert.deepEqual(safeAreaProblems('ios', false, missing), ['mt-safe is undefined, not 62,0,0,0'])
})

test('a device without insets proves nothing', () => {
  assert.equal(
    safeAreaProblems('ios', false, { ...good('ios', false), insets: [0, 0, 0, 0] }).length,
    1,
  )
})

test("the template's home screen takes the link to the screen", () => {
  const home = readFileSync(`${EXPO_TEMPLATE}src/app/index.tsx`, 'utf8')
  assert.match(deviceHome(home), /href="\/safe-area"/)
  assert.throws(() => deviceHome('nothing'))
})

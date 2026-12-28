import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  checkSteps,
  crossedWindow,
  dragCoordinates,
  focusedRow,
  keyDelivery,
  readSteps,
  windowSteps,
} from './sortable-speech.mjs'

test('input focus and Android receipt are independent of JS delivery', () => {
  const xml =
    '<node content-desc="Move Row 0" focused="false"/><node focused="true" content-desc="Move Row 12"/>'
  assert.equal(focusedRow(xml), '12')
  assert.equal(focusedRow('<node focused="true" content-desc="Volume"/>'), 'slider')
  assert.equal(focusedRow('<node focused="true" content-desc="Queue"/>'), null)
  const trace = 'I HozoKey : down alt=true row=12\nI ReactNativeJS: [hozo-key] down alt=false'
  assert.deepEqual(keyDelivery(trace, true, '12'), { android: true, js: false })
  assert.deepEqual(keyDelivery(trace, true, '1'), { android: false, js: false })
  assert.deepEqual(keyDelivery(trace, false, '12'), { android: false, js: true })
})

test('only a committed move beyond visible and overscan rows counts as auto-scroll', () => {
  const node = (i, y) => `<node content-desc="Move Row ${i}" bounds="[10,${y}][310,${y + 96}]" />`
  assert.deepEqual(dragCoordinates(node(0, 100) + node(4, 484)), [160, 148, 160, 578])
  assert.throws(() => dragCoordinates(node(0, 100)), /row 4/)
  assert.equal(crossedWindow(undefined), false)
  for (const zero of [-1, 4, 5, 6, 1000]) {
    assert.equal(crossedWindow({ count: 1000, first: '1', zero }), zero === 6)
  }
})

test('moving to the end must keep focus on the moved handle', () => {
  const want = windowSteps[1]
  const got = { ...want, focus: { label: want.focus, enabled: true, actions: want.actions } }
  assert.deepEqual(checkSteps([got], [want]), [])
  assert.equal(checkSteps([{ ...got, focus: null }], [want]).length, 1)
})

const line = (tag, text) => `         1765700000.123  4242  4242 I ${tag}: ${text}`
const logcat = [
  '--------- beginning of main',
  line('HozoSpeech', 'said before any step'),
  line('HozoStep', 'Move down'),
  line('ReactNativeJS', `'[hozo-sortable] {"Tasks":["B","A"]}'`),
  line('HozoSpeech', 'A moved to position 2 of 2'),
  line('HozoA11yDriver', 'act Move down returned true'),
  line('HozoA11yDriver', 'focused label="Move A" enabled=true actions=[Move up|Move to top]'),
  line('HozoStep', 'gone'),
  line('HozoA11yDriver', 'focused nothing'),
].join('\n')
const down = {
  step: 'Move down',
  focus: 'Move A',
  actions: ['Move up', 'Move to top'],
  said: ['A moved to position 2 of 2'],
  order: { Tasks: ['B', 'A'] },
}

test('speech, focus and order are read per step', () => {
  assert.deepEqual(readSteps(logcat), [
    {
      step: 'Move down',
      said: ['A moved to position 2 of 2'],
      focus: { label: 'Move A', enabled: true, actions: ['Move up', 'Move to top'] },
      order: { Tasks: ['B', 'A'] },
    },
    { step: 'gone', said: [], focus: null },
  ])
  assert.deepEqual(checkSteps(readSteps(logcat), [down]), [])
})

test('silence, a repeat, a lost focus and a step that never ran are problems', () => {
  const steps = readSteps(logcat)
  steps[0].said.push('A moved to position 2 of 2')
  assert.deepEqual(
    checkSteps(steps, [
      down,
      { step: 'gone', focus: 'Move A', actions: [], said: ['x'] },
      { step: 'never', focus: 'x', actions: [] },
    ]),
    [
      'Move down: "A moved to position 2 of 2" was said 2 times, not once',
      'gone: the focus is on nothing, not "Move A"',
      'gone: "x" was said 0 times, not once',
      'never: never ran',
    ],
  )
})

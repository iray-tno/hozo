import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkSteps, readSteps } from './sortable-speech.mjs'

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

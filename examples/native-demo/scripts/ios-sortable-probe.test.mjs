import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readProbe } from './ios-sortable-probe.mjs'
import { checkSteps } from './sortable-speech.mjs'

const element = (label, y, more = {}) => ({
  label,
  y,
  enabled: true,
  reachable: true,
  actions: [],
  ...more,
})
const alpha = element('Move Alpha', 60, { actions: ['Move up'] })
const elements = [
  element('Done', 90),
  element('Tasks', 10),
  element('Move Echo', 100),
  alpha,
  element('Move Bravo', 30),
  element('Bravo', 31),
  element('Move Hidden', 40, { reachable: false }),
]
const lines = (...records) => records.map((record) => JSON.stringify(record)).join('\n')
const down = {
  step: 'Move down',
  performed: true,
  posted: [
    { kind: 'announcement', text: 'Alpha moved to position 2 of 2' },
    { kind: 'focus', text: 'Move Alpha' },
  ],
  focus: alpha,
  elements,
}

test('a step has what was posted, where the focus went and the order drawn', () => {
  const { steps } = readProbe(lines(down, { done: true }))
  assert.deepEqual(steps, [
    {
      step: 'Move down',
      said: ['Alpha moved to position 2 of 2'],
      posted: ['Alpha moved to position 2 of 2', '→ Move Alpha'],
      order: { Tasks: ['Bravo', 'Hidden', 'Alpha'], Done: ['Echo'] },
      focus: alpha,
    },
  ])
})

test('the start lists each handle a screen reader can reach', () => {
  const { steps } = readProbe(lines({ ...down, step: 'start', posted: [], focus: null }))
  assert.deepEqual(
    steps.map(({ step }) => step),
    ['start: Move Echo', 'start: Move Alpha', 'start: Move Bravo'],
  )
})

test('an action that was not offered is a problem, whatever the last step left', () => {
  const { steps } = readProbe(lines({ ...down, performed: false, posted: [] }))
  assert.deepEqual(
    checkSteps(steps, [{ step: 'Move down', focus: 'Move Alpha', actions: ['Move up'] }]),
    ['Move down: the focus is on nothing, not "Move Alpha"'],
  )
})

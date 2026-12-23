import assert from 'node:assert/strict'
import test from 'node:test'
import { flatOptions, openAt, selectAction } from './select-state.ts'

const options = [
  { value: 'a', disabled: true },
  { value: 'b' },
  { value: 'c', disabled: true },
  { value: 'd' },
  { value: 'e', disabled: true },
]
const at = (key: string, active: number | null, open = true, value = '') => {
  const action = selectAction({ key }, options, { open, active, value })
  return action && 'at' in action ? action.at : action
}

test('groups are flattened in order', () => {
  const grouped = [{ value: 'x' }, { label: 'G', options: [{ value: 'y' }, { value: 'z' }] }]
  assert.deepEqual(
    flatOptions(grouped).map((option) => option.value),
    ['x', 'y', 'z'],
  )
})

test('the list opens on the chosen option, or on the first that can be chosen', () => {
  assert.equal(openAt(options, 'd'), 3)
  assert.equal(openAt(options, ''), 1)
  assert.equal(openAt(options, 'c'), 1, 'a disabled value cannot be stood on')
  assert.equal(openAt([], ''), null)
  for (const key of ['ArrowDown', 'ArrowUp', 'Enter', ' '])
    assert.equal(at(key, null, false, 'd'), 3)
  assert.equal(at('Home', null, false, 'd'), 1)
  assert.equal(at('End', null, false), 3)
  assert.equal(at('Tab', null, false), null, 'Tab on a closed select only moves on')
  assert.equal(at('Escape', null, false), null, 'and Escape is left to what is around it')
})

test('the arrows skip disabled options and stop at the ends', () => {
  assert.equal(at('ArrowDown', 1), 3)
  assert.equal(at('ArrowDown', 3), 3)
  assert.equal(at('ArrowUp', 3), 1)
  assert.equal(at('ArrowUp', 1), 1)
  assert.equal(at('PageDown', 1), 3)
  assert.equal(at('PageUp', 3), 1)
})

test('Enter, Space and Alt+Up choose; Tab chooses and moves on; Escape only closes', () => {
  const open = { open: true, active: 1, value: '' }
  const stay = { type: 'choose', stay: true }
  assert.deepEqual(selectAction({ key: 'Enter' }, options, open), stay)
  assert.deepEqual(selectAction({ key: ' ' }, options, open), stay)
  assert.deepEqual(selectAction({ key: 'ArrowUp', altKey: true }, options, open), stay)
  assert.deepEqual(selectAction({ key: 'Tab' }, options, open), { type: 'choose', stay: false })
  assert.deepEqual(selectAction({ key: 'Escape' }, options, open), { type: 'close' })
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chosenOptions, lastRemovable, toggleChosen } from './combobox-chosen.ts'

const options = [
  { value: 'a', label: 'Ada' },
  { value: 'b', label: 'Bo', disabled: true },
  { value: 'c', label: 'Cy' },
]

test('choosing adds at the end, and choosing again takes away', () => {
  assert.deepEqual(toggleChosen(['c'], 'a'), ['c', 'a'])
  assert.deepEqual(toggleChosen(['c', 'a'], 'c'), ['a'])
})

test('the chosen are drawn in the order they were chosen, without one the list does not have', () => {
  assert.deepEqual(
    chosenOptions(options, ['c', 'gone', 'a']).map((option) => option.label),
    ['Cy', 'Ada'],
  )
})

test('Backspace takes the last one, but not a disabled one', () => {
  assert.equal(lastRemovable(chosenOptions(options, ['a', 'c', 'b']))?.value, 'c')
  assert.equal(lastRemovable(chosenOptions(options, ['b'])), undefined)
  assert.equal(lastRemovable([]), undefined)
})

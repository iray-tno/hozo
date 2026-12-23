import assert from 'node:assert/strict'
import test from 'node:test'
import { allState, toggleAll, toggleOne } from './checkbox-group-state.ts'

const days = [{ value: 'mon' }, { value: 'tue' }, { value: 'wed' }]
const shut = [{ value: 'mon' }, { value: 'tue' }, { value: 'sun', disabled: true }]

test('select-all is checked for all, mixed for some and unchecked for none', () => {
  assert.equal(allState(days, []), false)
  assert.equal(allState(days, ['tue']), 'mixed')
  assert.equal(allState(days, ['wed', 'mon', 'tue']), true)
  assert.equal(allState([], []), false)
})

test('a disabled option has no say in it', () => {
  assert.equal(allState(shut, ['mon', 'tue']), true)
  assert.equal(allState(shut, ['sun']), false)
  assert.equal(allState([{ value: 'sun', disabled: true }], ['sun']), false)
})

test('pressing select-all chooses all from none and from some, and clears from all', () => {
  assert.deepEqual(toggleAll(days, []), ['mon', 'tue', 'wed'])
  assert.deepEqual(toggleAll(days, ['wed']), ['mon', 'tue', 'wed'])
  assert.deepEqual(toggleAll(days, ['mon', 'tue', 'wed']), [])
})

test('pressing select-all leaves a disabled option as it was', () => {
  assert.deepEqual(toggleAll(shut, []), ['mon', 'tue'])
  assert.deepEqual(toggleAll(shut, ['sun']), ['mon', 'tue', 'sun'])
  assert.deepEqual(toggleAll(shut, ['mon', 'tue', 'sun']), ['sun'])
})

test('a choice is in the order of the options, and keeps a value that has none', () => {
  assert.deepEqual(toggleOne(days, ['wed'], 'mon'), ['mon', 'wed'])
  assert.deepEqual(toggleOne(days, ['mon', 'wed'], 'mon'), ['wed'])
  assert.deepEqual(toggleOne(days, ['holiday'], 'tue'), ['tue', 'holiday'])
  assert.deepEqual(toggleAll(days, ['holiday']), ['mon', 'tue', 'wed', 'holiday'])
})

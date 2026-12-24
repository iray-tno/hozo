import assert from 'node:assert/strict'
import test from 'node:test'
import { nextTableSort } from './table-sort.ts'

test('a new column starts ascending, and the same one turns round', () => {
  const first = nextTableSort(null, 'price')
  assert.deepEqual(first, { column: 'price', direction: 'ascending' })
  const second = nextTableSort(first, 'price')
  assert.deepEqual(second, { column: 'price', direction: 'descending' })
  assert.deepEqual(nextTableSort(second, 'price'), first)
  assert.deepEqual(nextTableSort<string>(second, 'name'), {
    column: 'name',
    direction: 'ascending',
  })
})

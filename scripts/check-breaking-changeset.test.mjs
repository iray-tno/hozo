import assert from 'node:assert/strict'
import { test } from 'node:test'

import { breakingProblem } from './check-breaking-changeset.mjs'

test('a breaking title needs a changeset that says so', () => {
  assert.match(breakingProblem('fix(ui)!: stack the children', []), /adds no changeset/)
  assert.match(breakingProblem('fix(ui)!: stack the children', ['Stacks them.']), /no changeset in/)
  assert.match(breakingProblem('feat!: stack the children', []), /adds no changeset/)
  const said = ['Other.', '**Breaking:** children stack. Add `flex-row`.']
  assert.equal(breakingProblem('fix(ui)!: stack the children', said), undefined)
})

test('any other title is left alone', () => {
  assert.equal(breakingProblem('fix(ui): stack the children', []), undefined)
  assert.equal(breakingProblem('fix(ui): say "stop!: now"', []), undefined)
})

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const literal = (file: string, name: string) =>
  readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8').match(
    new RegExp(`const ${name} =\\n  '([^']*)'`),
  )?.[1]

test('a box in a group has the class list of a box alone', () => {
  const alone = literal('toggle.tsx', 'box')
  assert.ok(alone)
  assert.equal(literal('checkbox-group.tsx', 'row'), alone)
})

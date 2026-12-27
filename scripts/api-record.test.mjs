import assert from 'node:assert/strict'
import { test } from 'node:test'

import { difference, render, typesTarget, withoutInternalNames } from './api-record.mjs'

test('each platform reads the declarations its consumers read', () => {
  const target = {
    'react-native': { types: './dist/a.native.d.ts', default: './dist/a.native.js' },
    types: './dist/a.d.ts',
    default: './dist/a.js',
  }
  assert.equal(typesTarget(target, 'web'), './dist/a.d.ts')
  assert.equal(typesTarget(target, 'native'), './dist/a.native.d.ts')
  assert.equal(typesTarget('./dist/a.js', 'web'), './dist/a.d.ts')
  assert.equal(typesTarget('./src/a.tsx', 'web'), './src/a.tsx')
})

test('a compiled twin is left out, and a name that only starts with Hozo is not', () => {
  assert.deepEqual(withoutInternalNames(['Chip', 'HozoChip', 'HozoConfig']), ['Chip', 'HozoConfig'])
})

test('a line says when only one platform has it', () => {
  const text = render(
    { '@hozo/a': { Chip: ['label', 'title?'], Web: ['x'] } },
    { '@hozo/a': { Chip: ['label'] } },
  )
  assert.equal(
    text,
    ['@hozo/a', '  Chip', '    label', '    title?  (Web only)', '  Web  (Web only)', '    x'].join(
      '\n',
    ),
  )
})

test('a removed name and a newly required member are both reported', () => {
  const before = render({ a: { Chip: ['label?'], Old: [] } }, { a: { Chip: ['label?'], Old: [] } })
  const after = render({ a: { Chip: ['label'] } }, { a: { Chip: ['label'] } })
  assert.deepEqual(difference(before, after), ['- a Chip: label?', '- a Old', '+ a Chip: label'])
  assert.deepEqual(difference(before, before), [])
})

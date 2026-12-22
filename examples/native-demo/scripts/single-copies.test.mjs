import assert from 'node:assert/strict'
import { test } from 'node:test'
import { duplicatedPackages } from './single-copies.mjs'

const module = (id, path) => `__d(function () {\n},${id},[1,2],"${path}");`

test('an installed package from two places is reported once, by name', () => {
  assert.deepEqual(
    duplicatedPackages(
      [
        module(0, 'index.js'),
        module(1, '../../node_modules/.pnpm/a_1/node_modules/a/index.js'),
        module(2, '../../node_modules/.pnpm/a_1/node_modules/a/other.js'),
        module(3, '../../node_modules/.pnpm/a_2/node_modules/a/index.js'),
        module(4, '../../node_modules/.pnpm/b_1/node_modules/@s/b/index.js'),
        module(5, '../../node_modules/.pnpm/b_1/node_modules/@s/c/index.js'),
        module(6, '../../node_modules/.pnpm/c_1/node_modules/inner/index.js'),
        module(7, '../../node_modules/.pnpm/c_2/node_modules/inner/index.js'),
      ].join('\n'),
      ['a', '@s/b', 'not-bundled'],
    ),
    ['a'],
  )
})

test('a bundle without module paths is refused, not passed', () => {
  assert.throws(() => duplicatedPackages('__d(function(){},0,[1]);'), /development/)
})

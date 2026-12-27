import assert from 'node:assert/strict'
import { test } from 'node:test'

import { metadataFor, PACKAGE_NAMES, packageNameFor, stabilityFor } from './package-metadata.mjs'
import {
  packagesPageProblems,
  stabilityCell,
  stabilityNotice,
  stabilityProblem,
} from './package-stability.mjs'

const experimental = { level: 'experimental', missing: 'It has no labels.' }
const partly = { level: 'stable', experimentalEntries: { './new': 'it is new.' } }

test('every published package declares a level, and none of it reaches package.json', () => {
  for (const name of PACKAGE_NAMES) {
    assert.doesNotThrow(() => stabilityFor(name), name)
    assert.equal(metadataFor(name).stability, undefined, name)
  }
})

test('a declaration that says too little or names an unknown entry is refused', () => {
  assert.match(stabilityProblem(undefined), /needs a stability level/)
  assert.match(stabilityProblem({ level: 'beta' }), /needs a stability level/)
  assert.match(stabilityProblem({ level: 'experimental' }), /what is missing/)
  assert.match(stabilityProblem({ ...experimental, level: 'stable' }), /but is stable/)
  assert.match(stabilityProblem(partly, ['.']), /does not export it/)
  assert.equal(stabilityProblem(partly, ['.', './new']), undefined)
})

test('a README says what is missing and which entries are experimental', () => {
  assert.match(stabilityNotice(experimental, '@hozo/a', '#'), /^> \*\*Experimental\.\*\* It has no/)
  assert.match(
    stabilityNotice(partly, '@hozo/a', '#'),
    /`@hozo\/a\/new` is experimental: it is new/,
  )
})

test('the page is held to the declared levels', () => {
  const page = (cell) =>
    ['| Package | Stability | Docs |', '| --- | --- | --- |', `| \`@hozo/a\` | ${cell} | x |`].join(
      '\n',
    )
  const packages = [{ name: '@hozo/a', stability: partly }]
  assert.deepEqual(packagesPageProblems(page(stabilityCell(partly, '@hozo/a')), packages), [])
  assert.match(packagesPageProblems(page('Stable'), packages)[0], /is "Stable", not/)
  assert.match(packagesPageProblems('', packages)[0], /not on the Packages page/)
  const noColumn = '| Package | Docs |\n| --- | --- |\n| `@hozo/a` | x |'
  assert.match(packagesPageProblems(noColumn, packages)[0], /is "", not/)
})

test('create-hozo is named as npm names it', () => {
  assert.equal(packageNameFor('create-hozo'), 'create-hozo')
})

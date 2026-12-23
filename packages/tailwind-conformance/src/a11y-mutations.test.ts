import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { measureA11yMutations, measureMutations } from './a11y-mutations.ts'

test('each accessibility mutation introduces its expected diagnostic on both platforms', () => {
  const snapshot = JSON.parse(readFileSync(new URL('../snapshot.json', import.meta.url), 'utf8'))
  for (const [section, { counts, failures }] of Object.entries(measureA11yMutations())) {
    assert.deepEqual(failures, [], `${section}: ${failures.join('; ')}`)
    assert.ok(counts.cases > 0)
    assert.deepEqual(counts, snapshot[section], section)
  }
})

test('a different warning, a pre-existing warning and a missing component are distinct', () => {
  const fixture = {
    name: 'probe',
    code: 'EXPECTED',
    control: '<View />',
    edit: ['View', 'Button'] as [string, string],
  }
  const probe = (before: string[], after?: string[]) => {
    const output = [before, after].map((codes) =>
      codes ? [{ diagnostics: codes.map((code) => ({ code })) }] : [],
    )
    return measureMutations(() => output.shift() ?? [], [fixture]).counts
  }
  assert.deepEqual(probe([], ['OTHER']), {
    cases: 1,
    hits: 0,
    misses: 1,
    falsePositives: 0,
    missingOutput: 0,
  })
  const noisy = probe(['EXPECTED'], ['EXPECTED'])
  assert.equal(noisy.falsePositives, 1)
  assert.equal(noisy.hits, 0)
  const incomplete = probe([])
  assert.equal(incomplete.missingOutput, 1)
  assert.equal(incomplete.misses, 0)
  assert.equal(incomplete.hits, 0)
})

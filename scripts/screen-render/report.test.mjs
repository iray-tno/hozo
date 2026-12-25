import assert from 'node:assert/strict'
import test from 'node:test'
import { report } from './report.mjs'
import { order, rounds } from './trials.js'

test('all six orders, ratios paired within each round, microseconds to ms', () => {
  assert.equal(new Set(Array.from({ length: 6 }, (_, i) => order(i).join())).size, 6)
  const samples = Array.from({ length: rounds }, (_, i) =>
    order(i).map((mode) => [
      (i + 1) * (mode === 'dynamic' ? 2000 : 1000),
      mode === 'compiled' ? 500 : 1000,
    ]),
  ).flat()
  const { mount, update } = report(samples).summary
  assert.equal(mount.hand.ms.median, 9.5)
  assert.deepEqual(mount.dynamic.vsHand, { median: 2, q1: 2, q3: 2 })
  assert.equal(update.compiled.vsHand.median, 0.5)
  assert.throws(() => report(samples.slice(1)))
  assert.throws(() => report(samples.with(0, [0, 100])))
  assert.throws(() => report('height mismatch'), /height mismatch/)
})

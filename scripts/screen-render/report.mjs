import assert from 'node:assert/strict'
import { modes, order, rounds, rows } from './trials.js'

function stats(samples) {
  const sorted = samples.toSorted((a, b) => a - b)
  function quantile(p) {
    const i = (sorted.length - 1) * p
    const lo = sorted[Math.floor(i)]
    return lo + (sorted[Math.ceil(i)] - lo) * (i % 1)
  }
  return { median: quantile(0.5), q1: quantile(0.25), q3: quantile(0.75) }
}

export function report(samples) {
  assert.ok(Array.isArray(samples), String(samples))
  assert.equal(samples.length, rounds * modes.length)
  const results = []
  for (let round = 0; round < rounds; round++) {
    for (const mode of order(round)) {
      const pair = samples[results.length]
      assert.ok(
        Array.isArray(pair) &&
          pair.length === 2 &&
          pair.every((n) => Number.isSafeInteger(n) && n > 0),
      )
      const [mount, update] = pair.map((us) => us / 1000)
      results.push({ round, mode, mount, update })
    }
  }
  const summary = {}
  for (const phase of ['mount', 'update']) {
    const hand = results.filter((r) => r.mode === 'hand')
    summary[phase] = {}
    for (const mode of modes) {
      const times = results.filter((r) => r.mode === mode).map((r) => r[phase])
      summary[phase][mode] = {
        ms: stats(times),
        vsHand: stats(times.map((t, i) => t / hand[i][phase])),
      }
    }
  }
  return { rows, rounds, summary, results }
}

import assert from 'node:assert/strict'
import test from 'node:test'
import { BEAT, slackAt, stepsAt } from './timeline.ts'

test('one move to a beat, at rest between two of them, and never back', () => {
  let last = stepsAt(0)
  assert.equal(last, 0.5)
  for (let clock = 0; clock < BEAT * 6; clock += 1 / 240) {
    const now = stepsAt(clock)
    assert.ok(now >= last && now - last < 0.02, `from ${last} to ${now}`)
    last = now
  }
  for (let beat = 0; beat < 6; beat++) {
    assert.ok(Math.abs(stepsAt(beat * BEAT + 1e-9) - (beat + 0.5)) < 1e-6)
    assert.equal(stepsAt((beat + 0.9) * BEAT), beat + 1.5, 'the hands rest')
  }
})

test('the cord comes up under a move and is pulled tight again before the next', () => {
  let highest = 0
  for (let clock = 0; clock < BEAT; clock += 1 / 240) highest = Math.max(highest, slackAt(clock))
  assert.ok(highest > 0.99 && highest <= 1)
  assert.equal(slackAt(0), 0)
  assert.ok(slackAt(BEAT * 0.8) < 1e-9 && slackAt(BEAT * 0.99) < 1e-9)
})

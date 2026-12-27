import assert from 'node:assert/strict'
import test from 'node:test'
import { AWAY, bend, columnAt, FREE, nextBar, PITCH, placeOf, sideOf } from './loom.ts'
import { CHIDORI_PATTERNS, ROWS, WEAVES } from './weave.ts'

const STEP = 1 / 240

test('every bar of every pattern has others on both sides of it, or it would fall out', () => {
  for (const pattern of CHIDORI_PATTERNS) {
    const { over, repeat } = WEAVES[pattern]
    const columns = Array.from({ length: repeat }, (_, column) =>
      Array.from({ length: ROWS }, (_, row) => over(column, row)),
    )
    for (const [column, own] of columns.entries()) {
      assert.ok(own.includes(true) && own.includes(false), `${pattern}, upright bar ${column}`)
    }
    for (let row = 0; row < ROWS; row++) {
      const own = columns.map((column) => column[row])
      assert.ok(own.includes(true) && own.includes(false), `${pattern}, bar ${row} across`)
    }
  }
})

test('plain is one in front and one behind, and houndstooth two and two in fours of a wood', () => {
  const { plain, houndstooth } = WEAVES
  for (let column = 0; column < 16; column++) {
    for (let row = 0; row < ROWS - 1; row++) {
      const own = column % plain.repeat
      assert.notEqual(plain.over(own, row), plain.over((own + 1) % plain.repeat, row))
      assert.notEqual(plain.over(own, row), plain.over(own, row + 1))
      const at = column % houndstooth.repeat
      const beside = (by: number) => houndstooth.over((at + by) % houndstooth.repeat, row)
      assert.equal(Number(beside(0)) + Number(beside(1)) + Number(beside(2)) + Number(beside(3)), 2)
      assert.equal(beside(0), !beside(2))
      // One further on with every bar.
      assert.equal(beside(0), houndstooth.over((at + 7) % houndstooth.repeat, row + 1))
    }
  }
  const lights = Array.from({ length: 8 }, (_, i) => houndstooth.lightColumn(i))
  assert.deepEqual(lights, [true, true, true, true, false, false, false, false])
  assert.deepEqual(
    lights,
    Array.from({ length: 8 }, (_, i) => houndstooth.lightRow(i)),
  )
})

test('what the upright bars spell is the name', () => {
  const { over, full } = WEAVES.hozo
  const lines = Array.from({ length: ROWS }, (_, i) =>
    Array.from({ length: full }, (_, column) => (over(column, ROWS - 1 - i) ? '#' : ' ')).join(''),
  )
  assert.deepEqual(lines.slice(2, -2), [
    ' # # ### ### ### ',
    ' # # # #   # # # ',
    ' ### # #  #  # # ',
    ' # # # # #   # # ',
    ' # # ### ### ### ',
  ])
})

test('the lattice moves on evenly, and each bar comes to rest on it in time', () => {
  for (let now = 0; now < 3; now += STEP) {
    const next = nextBar(now)
    assert.ok(next > now && next - now <= 1)
    for (let column = next - 4; column < next; column++) {
      assert.equal(columnAt(column, now), placeOf(column, now), 'what is woven moves as one')
    }
    assert.ok(Math.abs(placeOf(next, now) - placeOf(next - 1, now) - PITCH) < 1e-9)
    assert.ok(columnAt(next, now) >= placeOf(next, now))
  }
  // From out of sight, only ever closer, and there before the next one sets off.
  let last = columnAt(1, 0)
  assert.equal(last, placeOf(1, 0) + AWAY)
  for (let now = STEP; now < 1; now += STEP) {
    const at = columnAt(1, now)
    assert.ok(at < last && last - at < 2.2, `from ${last} to ${at}`)
    last = at
  }
  assert.equal(columnAt(1, 0.97), placeOf(1, 0.97))
})

test('the bars across bend at the end of the lattice and are straight beyond it', () => {
  assert.equal(bend(-5 * PITCH), 0)
  assert.equal(bend(FREE), 1)
  for (let x = -6 * PITCH; x < 10 * PITCH; x += 0.05) {
    const [before, here, after] = [bend(x - 0.05), bend(x), bend(x + 0.05)]
    assert.ok(after >= here && here >= before)
    const bent = after - 2 * here + before
    assert.ok(bent >= -1e-9 && bent < 2e-5, `a kink at ${x}`)
    if (x > FREE + 0.05) assert.ok(Math.abs(bent) < 1e-9)
  }
})

test('they are where the last bar needs them when it arrives, and then where the next one does', () => {
  for (const before of [true, false]) {
    for (const after of [true, false]) {
      assert.equal(sideOf(7, before, after), before ? -1 : 1)
      assert.equal(sideOf(7.5, before, after), after ? -1 : 1)
      assert.equal(sideOf(7.999, before, after), after ? -1 : 1)
      let last = sideOf(7, before, after)
      let level = 1
      for (let now = 7; now < 8; now += STEP) {
        const side = sideOf(now, before, after)
        assert.ok(Math.abs(side) <= 1 && Math.abs(side - last) < 0.04)
        level = Math.min(level, Math.abs(side))
        last = side
      }
      assert.ok(level < 0.35, 'it goes back into line in between')
    }
  }
})

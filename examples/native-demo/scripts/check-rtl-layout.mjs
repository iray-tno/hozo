import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

export function checkRtlLayout(log, direction) {
  assert.ok(direction === 'ltr' || direction === 'rtl', 'choose ltr or rtl')
  const marker = '[hozo-rtl-layout] '
  const line = log.split(/\r?\n/).findLast((entry) => entry.includes(marker))
  assert.ok(line, 'no completed native layout receipt')
  const { rtl, swap, boxes } = JSON.parse(line.slice(line.indexOf(marker) + marker.length))
  assert.equal(rtl, direction === 'rtl', 'React Native direction')
  assert.equal(swap, true, 'React Native left/right swap should be on by default')
  // These values are in dp, before the screen density multiplier. Allow
  // rounding of child origins and widths at Yoga's pixel grid.
  const expected = {
    physical: [12.8, 0],
    logical: rtl ? [0, 12.8] : [12.8, 0],
    authored: rtl ? [99, 25.6] : [25.6, 99],
    nativePhysical: rtl ? [0, 12.8] : [12.8, 0],
  }
  const measured = {}
  for (const [name, [left, right]] of Object.entries(expected)) {
    const box = boxes?.[name]
    assert.ok(Number.isFinite(box?.x) && Number.isFinite(box?.width), `missing ${name} layout`)
    const edges = [box.x, 200 - box.x - box.width]
    assert.ok(
      Math.abs(edges[0] - left) <= 1 && Math.abs(edges[1] - right) <= 1,
      `${direction} ${name}: observed [${edges}], expected [${left},${right}] dp`,
    )
    measured[name] = { left: edges[0], right: edges[1], ...box }
  }
  return { direction, swap, measured }
}

if (import.meta.main) {
  const [direction, log] = process.argv.slice(2)
  console.log(JSON.stringify(checkRtlLayout(readFileSync(log, 'utf8'), direction), null, 2))
}

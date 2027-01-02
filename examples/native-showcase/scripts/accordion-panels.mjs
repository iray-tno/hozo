// Opens and closes the accordion of the docs demo on a device, and asks that
// what a panel holds is on screen whenever its header says it is open.
//
// A panel animates its height, and a Text is laid out no taller than its
// parent: the panel once measured its content while it closed, remembered the
// text as 0 high, and opened to an empty box from then on. No test without
// Yoga and a real text measurer can see that happen.

import assert from 'node:assert/strict'

const PANELS = [
  { header: 'When does it arrive?', content: 'Two days, or four to an island.' },
  { header: 'Can I send it back?', content: 'Within thirty days, unopened.' },
]

/**
 * @param {{
 *   open: () => void,
 *   tap: (label: string) => Promise<void>,
 *   settle: () => Promise<void>, -- longer than the panel's transition
 *   waitFor: (label: string) => Promise<unknown>,
 *   find: (label: string) => { rect: number[] } | undefined,
 *     -- read once, now: waiting would hide a panel that comes and goes
 *   capture?: (name: string) => void,
 * }} device
 */
export async function exerciseAccordion(device) {
  const [first, second] = PANELS
  const steps = []
  const height = (text) => {
    const rect = device.find(text)?.rect
    return rect ? rect[3] - rect[1] : 0
  }
  const look = (name) => {
    device.capture?.(`accordion-${name}`)
    const step = { name, first: height(first.content), second: height(second.content) }
    steps.push(step)
    return step
  }
  device.open()
  await device.waitFor(first.header)
  await device.settle()
  const rest = look('at-rest').first
  assert.ok(rest > 0, 'the panel open on mount shows its text')

  const press = async (panel, name) => {
    await device.tap(panel.header)
    await device.settle()
    return look(name)
  }
  const shows = (step, open) => {
    for (const key of ['first', 'second']) {
      if (key !== open) assert.equal(step[key], 0, `${step.name}: the ${key} panel is closed`)
      // A pixel for where the line lands.
      else
        assert.ok(
          Math.abs(step[key] - rest) <= 1,
          `${step.name}: the ${key} panel's text is ${step[key]}px high, not ${rest}px`,
        )
    }
  }
  shows(await press(first, 'closed'), undefined)
  shows(await press(first, 'reopened'), 'first')
  shows(await press(second, 'moved-on'), 'second')
  shows(await press(first, 'moved-back'), 'first')
  return steps
}

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { exerciseAccordion } from './accordion-panels.mjs'

const FIRST = ['When does it arrive?', 'Two days, or four to an island.']
const SECOND = ['Can I send it back?', 'Within thirty days, unopened.']

/** An accordion whose panels, once closed, reopen `reopened` high. */
function device(reopened) {
  let open = FIRST[0]
  const heights = { [FIRST[1]]: 50, [SECOND[1]]: 50 }
  return {
    open: () => {},
    waitFor: async () => {},
    settle: async () => {},
    tap: async (header) => {
      const closing = [FIRST, SECOND].find(([name]) => name === open)
      if (closing) heights[closing[1]] = reopened
      open = open === header ? null : header
    },
    find: (text) => {
      const shown = [FIRST, SECOND].find(([, content]) => content === text)
      return shown?.[0] === open ? { rect: [0, 0, 100, heights[text]] } : undefined
    },
  }
}

test('a panel that reopens to its own text passes', async () => {
  const steps = await exerciseAccordion(device(50))
  assert.deepEqual(
    steps.map(({ first, second }) => [first, second]),
    [
      [50, 0],
      [0, 0],
      [50, 0],
      [0, 50],
      [50, 0],
    ],
  )
})

test('a panel that reopens with its text squeezed away does not', async () => {
  await assert.rejects(exerciseAccordion(device(0)), /reopened: the first panel's text is 0px/)
})

test('the texts it looks for are the demo’s', () => {
  const demo = readFileSync(
    new URL('../../../apps/landing/src/examples/ui/AccordionDemo.tsx', import.meta.url),
    'utf8',
  )
  for (const text of [...FIRST, ...SECOND]) assert.ok(demo.includes(`'${text}'`), text)
})

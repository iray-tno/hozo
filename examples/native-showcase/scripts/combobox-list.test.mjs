import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { exerciseCombobox } from './combobox-list.mjs'

const COUNTRIES = ['Japan', 'Jordan', 'Kenya']

/** A combobox that opens when touched, or only when typed into. */
function device({ touch = true, whole = true, floats = true } = {}) {
  let open = false
  let text = ''
  let chosen = 'nothing yet'
  let all = false
  const shown = () => COUNTRIES.filter((name) => all || name.startsWith(text))
  return {
    open: () => {},
    tap: async (label) => {
      if (label === 'Country') {
        open ||= touch
        all = whole || text === ''
      } else {
        assert.ok(open && shown().includes(label), `${label} is not there to touch`)
        text = label
        chosen = 'jo'
        open = false
      }
    },
    find: (label) =>
      label === `Chosen: ${chosen}`
        ? { rect: [0, open && !floats ? 300 : 60, 100, 80] }
        : undefined,
    type: (more) => {
      text += more
      all = false
      open = true
    },
    waitFor: async (label) => {
      const list = open ? (shown().length ? shown() : ['No results']) : []
      assert.ok([...list, `Chosen: ${chosen}`].includes(label), `${label} is not on screen`)
    },
  }
}

test('a field that opens when touched passes', () => exerciseCombobox(device()))

test('one that waits for typing does not', () =>
  assert.rejects(exerciseCombobox(device({ touch: false })), /Jordan is not on screen/))

test('nor one that shows only what the field already holds', () =>
  assert.rejects(exerciseCombobox(device({ whole: false })), /Kenya is not on screen/))

test('nor one whose list pushes down what follows it', () =>
  assert.rejects(exerciseCombobox(device({ floats: false })), /moved what follows/))

test('the words it looks for are the demo’s', () => {
  const demo = readFileSync(
    new URL('../../../apps/landing/src/examples/ui/ComboboxDemo.tsx', import.meta.url),
    'utf8',
  )
  for (const text of [
    'accessibilityLabel="Country"',
    "'jo', label: 'Jordan'",
    "label: 'Kenya'",
    'nothing yet',
  ])
    assert.ok(demo.includes(text), text)
})

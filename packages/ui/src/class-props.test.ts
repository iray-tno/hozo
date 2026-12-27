/**
 * Each class prop in the docs is handed to an element by its name.
 *
 * One left in a spread gets lost in two ways, and nothing says so. The
 * component's own list for that prop can stand after the spread, as it did for
 * `linkClassName` of `Breadcrumb`. And on React Native the compiler makes a style
 * of the `className` it sees on an element, but it sees none in a spread, so
 * `Breadcrumb` and `TableBody` did not have their caller's.
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

const root = path.join(import.meta.dirname, '..')
const { components } = JSON.parse(readFileSync(path.join(root, 'spec.json'), 'utf8')) as {
  components: { name: string; sourceFile?: string; slots?: { name: string }[] }[]
}

// The element these are spread on reads the class itself on React Native.
const READ_AT_RUN_TIME = [
  'Avatar.fallbackClassName',
  'ContextMenu.className',
  'InputGroup.className',
  'OtpInput.filledCellClassName',
  'ResizablePane.className',
  'Stepper.completedStepClassName',
  'Stepper.errorStepClassName',
]

test('a class prop in the docs is not left in a spread', () => {
  const spread: string[] = []
  let props = 0
  for (const { name, sourceFile, slots = [] } of components) {
    // The primitives are in the docs as well, and have no file here.
    if (!sourceFile) continue
    const code = readFileSync(path.join(root, sourceFile), 'utf8').replace(
      /\/\*[\s\S]*?\*\/|\/\/.*/g,
      '',
    )
    const component = new RegExp(
      `^(?:export )?function (?:Hozo|Styled)?${name}\\b[^;]*?\\{\\n[\\s\\S]*?^\\}`,
      'm',
    ).exec(code)?.[0]
    for (const { name: prop } of slots) {
      props++
      assert.ok(component, `${sourceFile} has no function for ${name}`)
      // As a value, and not only as an attribute's name.
      if (!new RegExp(`\\b${prop}\\b(?![=?:])`).test(component)) spread.push(`${name}.${prop}`)
    }
  }
  assert.deepEqual(spread.sort(), READ_AT_RUN_TIME)
  assert.ok(props >= 120, 'finding no class prop must not make this check green')
})

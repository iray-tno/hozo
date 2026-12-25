import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compileNative } from './index.ts'

// A colour is a string of its own in most styles, and a part of a longer one
// in these. There its quotes have to come off: with them the module does not
// parse, and the app does not build.
const families = [
  'shadow-md shadow-COLOUR',
  'inset-shadow-sm inset-shadow-COLOUR',
  'ring-2 ring-COLOUR',
  'inset-ring-2 inset-ring-COLOUR',
  'ring-2 ring-offset-2 ring-offset-COLOUR',
  'drop-shadow-md drop-shadow-COLOUR',
  'blur-sm drop-shadow-md hover:drop-shadow-COLOUR',
  'bg-linear-to-r from-COLOUR via-COLOUR to-COLOUR',
]

for (const family of families)
  test(`a colour is a part of the string in ${family}`, () => {
    for (const colour of ['red-500', 'red-500/50', 'black', 'current', 'transparent']) {
      const classes = family.replaceAll('COLOUR', colour)
      const [native] = compileNative(
        `import { Pressable } from '@hozo/core'
export const A = () => <Pressable className="${classes}" />`,
      )
      let styles: Record<string, Record<string, unknown>> = {}
      assert.doesNotThrow(() => {
        styles = new Function(`return (${native!.styles})`)()
      }, `${classes}: ${native!.styles}`)
      const strings = Object.values(styles)
        .flatMap((style) => Object.values(style))
        .filter((value) => typeof value === 'string')
      assert.ok(strings.length > 0, `${classes}: ${native!.styles}`)
      for (const value of strings) assert.doesNotMatch(value, /['"]/, classes)
    }
  })

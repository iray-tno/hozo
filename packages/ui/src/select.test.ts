import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const literal = (file: string, name: string) => {
  const found = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8').match(
    new RegExp(`const ${name} =\\s*'([^']*)'`),
  )?.[1]
  assert.ok(found, `${file} has no ${name}`)
  return found
}

test("the field is NativeSelect's and the sheet is BottomSheet's, class for class", () => {
  assert.ok(literal('select.tsx', 'field').endsWith(literal('native-select.tsx', 'field')))
  assert.equal(literal('select.tsx', 'chevron'), literal('native-select.tsx', 'chevron'))
  assert.equal(literal('select.tsx', 'sheetRoot'), literal('bottom-sheet.tsx', 'root'))
  assert.equal(literal('select.tsx', 'scrim'), literal('bottom-sheet.tsx', 'scrim'))
  assert.equal(literal('select.tsx', 'sheet'), literal('bottom-sheet.tsx', 'sheet'))
})

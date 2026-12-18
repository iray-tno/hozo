import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { ReactElement } from 'react'
import { hozoRuntimeText } from './runtime-text.ts'

test('compiled and uncompiled text keep line breaks by the same rule', () => {
  const compiled = readFileSync(
    new URL('../../../crates/hozo_web/src/runtime-text-base.css', import.meta.url),
    'utf8',
  )
  const uncompiled = (hozoRuntimeText(['a', '\n', 'b']) as ReactElement<{ children: string }>).props
    .children
  assert.equal(hozoRuntimeText(['a b', 1, null]), undefined)
  assert.equal(uncompiled.replaceAll(' ', ''), compiled.replace(/\s/g, '').replaceAll(' ', ''))
})

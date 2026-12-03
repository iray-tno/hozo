import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { componentList } from './ui-components.mjs'

test('packages/ui/COMPONENTS.md lists the props the components take', () => {
  const shipped = readFileSync(new URL('../packages/ui/COMPONENTS.md', import.meta.url), 'utf8')
  assert.equal(
    shipped.replaceAll('\r\n', '\n'),
    componentList(),
    'packages/ui/COMPONENTS.md is out of date; run pnpm build, then pnpm docs:components',
  )
})

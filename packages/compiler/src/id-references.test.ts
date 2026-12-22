import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCompiler } from './index.ts'

const compiler = createCompiler()

for (const native of [false, true]) {
  const target = native ? 'Native' : 'Web'
  const check = (jsx: string, setup = 'const id = useId()') => {
    const source = `import React, { useId } from 'react'
      import { View, Text, TextInput } from '@hozo/core'
      export function C() {
        ${setup}
        return (${jsx})
      }`
    const results = native ? compiler.compileNative(source) : compiler.compile(source)
    assert.ok(results.length > 0)
    return results.flatMap((result) =>
      result.diagnostics
        .filter((d) =>
          ['A11Y_UNRESOLVED_ID', 'A11Y_DUPLICATE_ID', 'ARIA_INVALID_VALUE'].includes(d.code),
        )
        .map((d) => d.code),
    )
  }

  test(`checks local ID targets on ${target}`, () => {
    for (const prop of ['aria-labelledby', 'aria-describedby', 'accessibilityLabelledBy']) {
      assert.deepEqual(check(`<TextInput ${prop}={id} />`), ['A11Y_UNRESOLVED_ID'])
      const wired = `<View><Text nativeID={id}>Name</Text><TextInput ${prop}={id} /></View>`
      assert.deepEqual(check(wired), [])
    }
    assert.deepEqual(check('<View aria-controls={id} />', 'const id = React.useId()'), [
      'A11Y_UNRESOLVED_ID',
    ])
    assert.deepEqual(check('<View aria-controls={id} />', 'const id = useId(); share(id)'), [])
    assert.deepEqual(check('<View aria-controls="external" />'), [])
  })

  test(`checks duplicate useId targets within one tree on ${target}`, () => {
    const pair = '<View><Text nativeID={id}>One</Text><Text nativeID={id}>Two</Text></View>'
    assert.deepEqual(check(pair), ['A11Y_DUPLICATE_ID'])
    assert.deepEqual(check(pair, 'const id = externalId'), [])
    const distinct = '<View><View nativeID={id} /><View nativeID={other} /></View>'
    assert.deepEqual(check(distinct, 'const id = useId(); const other = useId()'), [])
    assert.deepEqual(check('ok ? <View nativeID={id} /> : <View nativeID={id} />'), [])
  })

  test(`checks blank ID references on ${target}`, () => {
    assert.deepEqual(check('<View aria-controls="" aria-describedby={"  "} />'), [
      'ARIA_INVALID_VALUE',
      'ARIA_INVALID_VALUE',
    ])
    assert.deepEqual(check('<View aria-describedby="hint help" aria-description="" />'), [])
  })
}

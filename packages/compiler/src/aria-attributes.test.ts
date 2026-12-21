import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCompiler } from './index.ts'

const compiler = createCompiler()
const source = (props: string) =>
  `import { Button } from '@hozo/core'; const C = () => <Button onPress={go} ${props}>Save</Button>`

for (const native of [false, true]) {
  test(`validates ARIA names and literal values on ${native ? 'Native' : 'Web'}`, () => {
    const check = (props: string) => {
      const code = source(props)
      const result = native ? compiler.compileNative(code) : compiler.compile(code)
      return result.flatMap((entry) =>
        entry.diagnostics.filter(
          (d) => d.code === 'ARIA_UNKNOWN_ATTRIBUTE' || d.code === 'ARIA_INVALID_VALUE',
        ),
      )
    }
    const warnings = check('aria-lable="Save" aria-expanded="yes"')
    assert.deepEqual(warnings.map((d) => d.code).sort(), [
      'ARIA_INVALID_VALUE',
      'ARIA_UNKNOWN_ATTRIBUTE',
    ])
    assert.ok(warnings.every((d) => d.severity === 'warning'))
    assert.deepEqual(check('aria-label="Save" aria-expanded={false}'), [])
    assert.deepEqual(check('aria-expanded={open}'), [])
  })
}

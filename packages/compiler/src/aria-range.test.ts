import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCompiler } from './index.ts'

const compiler = createCompiler()

for (const native of [false, true]) {
  test(`checks explicit ARIA range bounds on ${native ? 'Native' : 'Web'}`, () => {
    const check = (value: string) => {
      const code = `import { View } from '@hozo/core'
        const C = () => <View role="slider" aria-valuemin={0} aria-valuemax={100} aria-valuenow={${value}} />`
      const result = native ? compiler.compileNative(code) : compiler.compile(code)
      return result.flatMap((entry) =>
        entry.diagnostics.filter((d) => d.code === 'ARIA_INVALID_VALUE'),
      )
    }
    const warnings = check('120')
    assert.equal(warnings.length, 1)
    assert.match(warnings[0]?.message ?? '', /aria-valuenow.*120.*aria-valuemax.*100/)
    assert.deepEqual(check('100'), [])
    assert.deepEqual(check('current'), [])
  })
}

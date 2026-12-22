import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCompiler } from './index.ts'

const compiler = createCompiler()

for (const native of [false, true]) {
  test(`checks blank accessible names on ${native ? 'Native' : 'Web'}`, () => {
    const missing = (jsx: string) => {
      const code = `import { TextInput, Dialog, Image } from '@hozo/core'
        const C = () => ${jsx}`
      const result = native ? compiler.compileNative(code) : compiler.compile(code)
      const warnings = result.flatMap((entry) =>
        entry.diagnostics.filter((d) => d.code === 'A11Y_MISSING_ACCESSIBLE_NAME'),
      )
      return warnings.length
    }

    for (const jsx of [
      '<TextInput aria-label="" />',
      '<TextInput accessibilityLabel={"   "} />',
      '<TextInput aria-label="&#32;" />',
      '<TextInput aria-labelledby=" " />',
      '<Dialog open onClose={close} accessibilityLabel="  " />',
    ]) {
      assert.equal(missing(jsx), 1, jsx)
    }

    for (const jsx of [
      '<TextInput aria-label={name} />',
      '<TextInput accessibilityLabel=" 名前 " />',
      '<TextInput aria-label="" aria-labelledby="caption" />',
      '<TextInput aria-label="" {...props} />',
      '<Image src="a.png" alt="" />',
    ]) {
      assert.equal(missing(jsx), 0, jsx)
    }
  })
}

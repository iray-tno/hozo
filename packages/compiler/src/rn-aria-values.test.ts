import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCompiler } from './index.ts'

const compiler = createCompiler()

for (const native of [false, true]) {
  const target = native ? 'Native' : 'Web'
  const check = (props: string) => {
    const source = `import { View } from '@hozo/core'
      const C = () => <View ${props} />`
    const result = native ? compiler.compileNative(source) : compiler.compile(source)
    assert.ok(result.length > 0)
    return result.flatMap((entry) =>
      entry.diagnostics.filter(
        (d) => d.code === 'ARIA_INVALID_VALUE' || d.code === 'ARIA_INCOMPLETE_PATTERN',
      ),
    )
  }

  test(`recognizes accessibilityValue.now on ${target}`, () => {
    for (const value of ['{ now }', '{ now: current }', 'value', '{ ...props }', '{ [key]: n }']) {
      assert.deepEqual(check(`role="slider" accessibilityValue={${value}}`), [])
    }
    assert.deepEqual(check('role="meter" accessibilityValue={{ now: 0 }}'), [])
    assert.deepEqual(check('role="slider" accessibilityValue={{ min: 0 }} aria-valuenow={5}'), [])
    const missing = check('role="slider" accessibilityValue={{ min: 0, max: 100 }}')
    assert.equal(missing.length, 1)
    assert.equal(missing[0]?.code, 'ARIA_INCOMPLETE_PATTERN')
    assert.match(missing[0]?.message ?? '', /aria-valuenow/)
  })

  test(`checks native range literals on ${target}`, () => {
    const slider = (members: string) =>
      check(`accessibilityRole="adjustable" accessibilityValue={{ ${members} }}`)
    const over = slider('min: 0, max: 100, now: 120')
    assert.equal(over.length, 1)
    assert.equal(over[0]?.code, 'ARIA_INVALID_VALUE')
    assert.match(over[0]?.message ?? '', /accessibilityValue\.now.*120.*max.*100/)
    assert.equal(slider('min: -2, now: -3').length, 1)
    assert.equal(slider('min: 4, max: 3, now: 5').length, 1)
    assert.deepEqual(slider('min: 3, max: 3, now: 3'), [])
    assert.deepEqual(slider('min: 0, max: 10, now: current'), [])
  })

  test(`checks mixed against the resolved role on ${target}`, () => {
    for (const role of ['switch', 'radio', 'menuitemradio', 'checkbox', 'menuitemcheckbox']) {
      const expected = role.endsWith('checkbox') ? 0 : 1
      for (const props of [
        `role="${role}" aria-checked="mixed"`,
        `accessibilityState={{ checked: "mixed" }} accessibilityRole="${role}"`,
      ]) {
        const invalid = check(props).filter((d) => d.code === 'ARIA_INVALID_VALUE')
        assert.equal(invalid.length, expected, props)
        if (expected) assert.ok(invalid[0]?.message.includes(role))
      }
    }
    assert.deepEqual(check('role={role} aria-checked="mixed"'), [])
    assert.deepEqual(check('role="switch" accessibilityState={{ checked }}'), [])
    assert.deepEqual(check('role="switch" aria-checked={false}'), [])
  })
}

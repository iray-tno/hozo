import assert from 'node:assert/strict'
import test from 'node:test'
import { compile, compileNative, createCompiler } from './index.ts'

const missing = 'A11Y_INTERACTIVE_WITHOUT_ROLE'
const source = (
  jsx: string,
) => `import { TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native'
export const Action = () => <View>{visible && ${jsx}}</View>`

for (const tag of ['TouchableOpacity', 'TouchableWithoutFeedback']) {
  const element = (attrs: string, child = '<View />') => `<${tag} ${attrs}>${child}</${tag}>`
  test(`${tag} reports a missing role on the action, including in a conditional`, () => {
    const jsx = element('onPress={expand} accessibilityLabel="Expand"')
    const input = source(jsx)
    for (const component of [
      compile(input)[0],
      compileNative(input)[0],
      createCompiler().compileNativeModule(input).components[0],
    ]) {
      assert.ok(component)
      const warnings = component.diagnostics.filter((d) => d.code === missing)
      assert.equal(warnings.length, 1)
      const [warning] = warnings
      assert.ok(warning)
      assert.equal(input.slice(warning.spanStart, warning.spanEnd), jsx)
      assert.match(warning.message, new RegExp(tag))
    }
  })

  test(`${tag} forwards a concrete role in the prop read by its Native host`, () => {
    for (const [attribute, value] of [
      ['accessibilityRole="button"', 'button'],
      ['role="link"', 'link'],
      ['role="checkbox"', 'checkbox'],
      ['accessibilityRole="header"', 'header'],
      ['accessibilityRole="togglebutton"', 'togglebutton'],
    ] as const) {
      const input = source(element(`onPress={go} ${attribute}`))
      const [native] = compileNative(input)
      assert.ok(native)
      assert.ok(!native.diagnostics.some((d) => d.code === missing))
      assert.ok(native.jsx.includes(`<${tag} accessibilityRole="${value}"`), native.jsx)
      assert.doesNotMatch(native.jsx, / role=/)
      assert.match(native.jsx, /onPress=\{go\}/)
    }
  })

  test(`${tag} keeps a conditional role and evaluates its condition once`, () => {
    for (const prop of ['role', 'accessibilityRole']) {
      const input = source(element(`onPress={go} ${prop}={choose() ? 'radio' : 'checkbox'}`))
      const [native] = compileNative(input)
      assert.ok(native)
      assert.ok(!native.diagnostics.some((d) => d.code === missing))
      assert.match(native.jsx, /accessibilityRole=/)
      assert.equal(native.jsx.split('choose()').length, 2)
      assert.doesNotMatch(native.jsx, / role=/)
    }
  })

  test(`${tag} respects role choices, effective opt-outs and absent handlers`, () => {
    const warns = (props: string) =>
      compileNative(source(element(props)))[0]!.diagnostics.some((d) => d.code === missing)
    for (const attrs of [
      '',
      'onPress={null}',
      'onPress={undefined}',
      'onPress={go} accessible={false}',
      'onPress={go} {...rest} accessible={false}',
      "onPress={go} accessibilityRole={radio ? 'radio' : 'checkbox'}",
    ])
      assert.equal(warns(attrs), false, attrs)
    for (const attrs of [
      'onPress={go} accessible="false"',
      'onPress={go} accessible={enabled}',
      'onPress={go} accessible={false} {...rest}',
      'onPress={go} disabled={busy}',
      "onPress={go} accessibilityRole={radio ? 'radio' : undefined}",
      "onPress={go} accessibilityRole={radio ? 'radio' : 'checkbox'} {...rest}",
    ])
      assert.equal(warns(attrs), true, attrs)
  })
}

test('only the feedback-free wrapper borrows its directly cloned child role', () => {
  const child = '<View role="button" />'
  for (const tag of ['TouchableOpacity', 'TouchableWithoutFeedback']) {
    const check = (content: string) =>
      compileNative(source(`<${tag} onPress={go}>${content}</${tag}>`))[0]!.diagnostics.some(
        (d) => d.code === missing,
      )
    assert.equal(check(child), tag === 'TouchableOpacity')
    assert.equal(check(`<View>${child}</View>`), true)
  }
})

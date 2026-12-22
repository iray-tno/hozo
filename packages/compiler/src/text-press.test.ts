import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCompiler } from './index.ts'

const compiler = createCompiler()
const warning = 'A11Y_PRESS_WITHOUT_KEYBOARD'
const source = (jsx: string) => `import { Text, View, Pressable } from '@hozo/core'
  export function C() { return (${jsx}) }`

test('Text onPress has a Native press path but a clickable span on Web', () => {
  const input = source('<Text accessibilityRole="button" onPress={go}>Go</Text>')
  const [web] = compiler.compile(input)
  const [native] = compiler.compileNative(input)
  assert.ok(web && native)
  assert.match(web.jsx, /<span .*onClick=\{go\}/)
  assert.match(native.jsx, /<Text .*onPress=\{go\}/)
  const issues = web.diagnostics.filter((d) => d.code === warning)
  assert.equal(issues.length, 1)
  assert.match(issues[0].message, /Text.*span.*keyboard/)
  assert.ok(!native.diagnostics.some((d) => d.code === warning))
})

test('only the Text warning moves when a View also has onPress', () => {
  const input = source('<View onPress={outer}><Text onPress={inner}>Go</Text></View>')
  for (const native of [false, true]) {
    const [result] = native ? compiler.compileNative(input) : compiler.compile(input)
    const issues = result.diagnostics.filter((d) => d.code === warning)
    assert.equal(issues.length, native ? 1 : 2)
    assert.ok(issues.some((d) => d.message.includes('View')))
  }
})

test('Web checks Text inside a conditional child when it renders the span', () => {
  const input = source('<View>{show && <Text onPress={go}>Go</Text>}</View>')
  const [web] = compiler.compile(input)
  const [native] = compiler.compileNative(input)
  assert.match(web.jsx, /<span onClick=\{go\}>/)
  assert.equal(web.diagnostics.filter((d) => d.code === warning).length, 1)
  assert.ok(!native.diagnostics.some((d) => d.code === warning))
})

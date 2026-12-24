import assert from 'node:assert/strict'
import test from 'node:test'
import { compile, compileNative } from './index.ts'

const keyboard = 'A11Y_PRESS_WITHOUT_KEYBOARD'
const nesting = 'A11Y_INTERACTIVE_NESTING'
const action = '<Pressable role="button" onPress={save}><Text>Save</Text></Pressable>'
const stop = 'e => e.stopPropagation()'

function check(jsx: string, expected: string[], emitted?: string) {
  const source = `import { View, Pressable, Text } from 'react-native'
export const Demo = () => ${jsx}`
  for (const build of [compile, compileNative]) {
    const [result] = build(source)
    assert.ok(result)
    const warnings = result.diagnostics.filter((d) => d.code === keyboard || d.code === nesting)
    assert.deepEqual(
      warnings.map((d) => d.code),
      expected,
      jsx,
    )
    if (emitted) assert.ok(result.jsx.includes(emitted), result.jsx)
    for (const warning of warnings) {
      if (warning.code === nesting)
        assert.equal(source.slice(warning.spanStart, warning.spanEnd), action)
    }
  }
}

test('a View that only stops bubbling keeps its handler without becoming a control', () => {
  for (const handler of [
    stop,
    '(event: MouseEvent) => { event.stopPropagation() }',
    'function (e) { return e.stopPropagation() }',
  ]) {
    const attr = `onClick={${handler}}`
    check(`<View ${attr}>${action}</View>`, [], attr)
  }
  check(`<View role="dialog" onClick={${stop}}>${action}</View>`, [])
  check(`<View {...props} onClick={${stop}}>${action}</View>`, [])
})

test('a real action, other receiver or possible overwrite still needs a keyboard path', () => {
  for (const handler of [
    'e => { e.stopPropagation(); save() }',
    'e => (save(), e.stopPropagation())',
    'e => other.stopPropagation()',
    'e => e.stopPropagation(save())',
    'e => e.preventDefault()',
    '(e = save()) => e.stopPropagation()',
    'stopPropagation',
  ])
    check(`<View onClick={${handler}}>${action}</View>`, [keyboard, nesting])

  check(`<View onClick={${stop}} {...props}>${action}</View>`, [keyboard, nesting])
  check(`<View onClick={${stop}} onPress={save}>${action}</View>`, [keyboard, nesting])
  check(`<View role={maybeRole} onClick={${stop}}>${action}</View>`, [keyboard, nesting])
  check(`<View role="button" onClick={${stop}}>${action}</View>`, [keyboard, nesting])
})

test('a propagation boundary cannot hide a higher interactive ancestor', () => {
  check(
    `<Pressable role="link" onPress={go}><View onClick={${stop}}>${action}</View></Pressable>`,
    [nesting],
  )
})

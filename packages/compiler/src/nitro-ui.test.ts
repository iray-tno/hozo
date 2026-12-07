import assert from 'node:assert/strict'
import test from 'node:test'

import { compileNitroUi } from './index.ts'

test('compileNitroUi lowers layout, style, and Text channels with packed 0xRRGGBBAA colours', () => {
  const source = `
import { View, Text } from '@hozo/core'

export function Card() {
  return (
    <View className="flex-1 p-4 gap-3 bg-blue-600 rounded-xl border border-slate-300 opacity-90">
      <Text className="text-white text-lg font-bold text-center">Hello</Text>
    </View>
  )
}
`
  const [component] = compileNitroUi(source)
  assert.ok(component, 'expected one lowered root component')
  assert.deepEqual(component.diagnostics, [])
  assert.deepEqual(component.nitroImports, ['Text', 'View'])
  assert.deepEqual(component.reactImports, [])
  assert.match(component.jsx, /layout=\{\{.*flex: 1.*paddingTop: 16.*borderWidth: 1.*\}\}/)
  assert.match(
    component.jsx,
    /style=\{\{.*background: 0x155dfcff.*opacity: 0\.9.*borderColor: 0xcad5e2ff.*cornerRadius: 12.*\}\}/,
  )
  assert.match(component.jsx, /color=\{0xffffffff\}/)
  assert.match(component.jsx, /fontSize=\{18\}/)
  assert.match(component.jsx, /fontWeight=\{'bold'\}/)
  assert.match(component.jsx, /textAlign=\{'center'\}/)
  assert.ok(typeof component.hookSlot === 'number')
})

test('compileNitroUi wires dark mode, safe area, tap gesture recognizer, and accessibility', () => {
  const source = `
import { Button, Text } from '@hozo/core'

export function Action({ onSave, busy }: { onSave: () => void; busy: boolean }) {
  return (
    <Button
      onPress={onSave}
      disabled={busy}
      accessibilityLabel="Save"
      className="pt-[env(safe-area-inset-top)] bg-blue-600 dark:bg-blue-400 disabled:opacity-50"
    >
      <Text className="text-white">Save</Text>
    </Button>
  )
}
`
  const [component] = compileNitroUi(source, { accessibility: 'proposed' })
  assert.ok(component)
  assert.ok(component.nitroImports.includes('useColorScheme'))
  assert.ok(component.nitroImports.includes('useSafeAreaInsets'))
  assert.ok(component.nitroImports.includes('TapGestureRecognizer'))
  assert.ok(component.reactImports.includes('useMemo'))
  assert.ok(component.prelude.some((line) => line.includes('useColorScheme()')))
  assert.ok(component.prelude.some((line) => line.includes('useSafeAreaInsets()')))
  assert.ok(component.prelude.some((line) => line.includes('new TapGestureRecognizer()')))
  assert.match(component.jsx, /gestureRecognizers=\{\[__hozoTap0\]\}/)
  assert.match(component.jsx, /isUserInteractionEnabled=\{!\(busy\)\}/)
  assert.match(component.jsx, /role="button" accessible aria-label=\{"Save"\}/)
  assert.deepEqual(component.diagnostics, [])
})

test('compileNitroUi emits no accessibility props by default, and warns where they are lost', () => {
  const source = `
import { Button, Text } from '@hozo/core'

export function Action({ onSave }: { onSave: () => void }) {
  return (
    <Button onPress={onSave} accessibilityLabel="Save">
      <Text>Save</Text>
    </Button>
  )
}
`
  const [component] = compileNitroUi(source)
  assert.ok(component)
  assert.doesNotMatch(component.jsx, /role=|aria-|accessible/)
  const gaps = component.diagnostics.filter((d) => d.code === 'A11Y_NAME_NOT_FORWARDED')
  assert.equal(gaps.length, 1, JSON.stringify(component.diagnostics))
  assert.match(gaps[0]?.message ?? '', /`aria-label`/)
  assert.throws(
    () => compileNitroUi(source, { accessibility: 'on' as 'off' }),
    /'off' or 'proposed'/,
  )
})

test('compileNitroUi reports unsupported v0.4.0 properties and variants explicitly', () => {
  const source = `
import { View, Text } from '@hozo/core'

export function Unsupported() {
  return (
    <View className="grid grid-cols-2 border-t-2 ps-4 hover:bg-red-500">
      <Text className="italic font-black underline">Hi</Text>
    </View>
  )
}
`
  const [component] = compileNitroUi(source)
  assert.ok(component)
  const webOnly = component.diagnostics.filter((d) => d.code === 'WEB_ONLY_PROPERTY_ON_NATIVE')
  assert.ok(webOnly.length >= 5, `expected explicit refusals, got ${JSON.stringify(webOnly)}`)
  assert.ok(component.diagnostics.some((d) => d.code === 'NOT_WIRED_ON_NATIVE'))
})

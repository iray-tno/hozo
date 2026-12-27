import assert from 'node:assert/strict'
import test from 'node:test'
import { compile, compileNative, createCompiler } from './index.ts'

const source = (
  jsx: string,
) => `import { View, Text, ScrollView, Pressable, Paragraph, Button, TouchableWithoutFeedback } from '@hozo/core'
  export function C() { return (${jsx}) }`
const name = 'ARIA_NAME_PROHIBITED'
const nesting = 'A11Y_INTERACTIVE_NESTING'
const action = '<Pressable role="button" onPress={go}>Go</Pressable>'

test('an inferred HTML role does not forbid a React Native label', () => {
  for (const jsx of [
    '<View accessible accessibilityLabel="Share" />',
    '<View accessibilityLabel="Share" />',
    '<Text accessibilityLabel="Share">S</Text>',
    '<Paragraph accessibilityLabel="Share">S</Paragraph>',
    '<ScrollView accessibilityLabel="Share" />',
    '<View>{open && <Pressable onPress={go} accessibilityLabel="Share" />}</View>',
  ]) {
    const [web] = compile(source(jsx))
    const [native] = compileNative(source(jsx))
    assert.ok(web && native)
    assert.ok(
      web.diagnostics.some((d) => d.code === name),
      jsx,
    )
    assert.ok(!native.diagnostics.some((d) => d.code === name), jsx)
    assert.match(native.jsx, /accessibilityLabel=\{"Share"\}/)
    if (jsx.includes('<Pressable')) {
      assert.ok(native.diagnostics.some((d) => d.code === 'A11Y_INTERACTIVE_WITHOUT_ROLE'))
    }
  }
})

test('explicit roles still reject prohibited names on both targets', () => {
  for (const role of ['generic', 'presentation', 'paragraph']) {
    const input = source(`<View role="${role}" accessible aria-label="Share" />`)
    for (const run of [compile, compileNative]) {
      assert.ok(
        run(input)[0]?.diagnostics.some((d) => d.code === name),
        role,
      )
    }
  }
})

test('Native allows accessibilityState on accessible View and header without aria-level', () => {
  const disabledView = source(
    '<View accessible accessibilityLabel="Countdown" accessibilityState={{ disabled: true }} />',
  )
  assert.ok(compile(disabledView)[0]?.diagnostics.some((d) => d.code === 'ARIA_PROP_NOT_ALLOWED'))
  assert.ok(
    !compileNative(disabledView)[0]?.diagnostics.some((d) => d.code === 'ARIA_PROP_NOT_ALLOWED'),
  )

  const headerView = source(
    '<View accessible accessibilityRole="header" accessibilityLabel="Section" />',
  )
  assert.ok(compile(headerView)[0]?.diagnostics.some((d) => d.code === 'ARIA_INCOMPLETE_PATTERN'))
  assert.ok(
    !compileNative(headerView)[0]?.diagnostics.some((d) => d.code === 'ARIA_INCOMPLETE_PATTERN'),
  )

  // Explicit/semantic roles on Native still reject disallowed states.
  const badButton = source(
    '<Button accessibilityState={{ selected: true }} onPress={go}>Save</Button>',
  )
  assert.ok(
    compileNative(badButton)[0]?.diagnostics.some((d) => d.code === 'ARIA_PROP_NOT_ALLOWED'),
  )
})

test('nested actions warn about focus on Native and markup on Web', () => {
  for (const props of [
    '',
    'accessible',
    'accessible={enabled}',
    'accessible="false"',
    'accessible={false} {...props}',
    'accessible={false} accessible',
  ]) {
    const input = source(
      `<Pressable role="button" onPress={go} ${props}><View>{ok && ${action}}</View></Pressable>`,
    )
    const web = compile(input)[0]?.diagnostics.find((d) => d.code === nesting)
    const native = compileNative(input)[0]?.diagnostics.find((d) => d.code === nesting)
    assert.ok(web && native, props)
    assert.match(web.message, /DOM/)
    assert.match(native.message, /VoiceOver.*TalkBack/)
    assert.doesNotMatch(native.message, /DOM|browser/)
    assert.equal(input.slice(native.spanStart, native.spanEnd), action)
  }
})

test('an accessible=false wrapper does not group Native children or hide an outer control', () => {
  const wrapper = `<TouchableWithoutFeedback onPress={dismiss} accessible={false}><View>${action}</View></TouchableWithoutFeedback>`
  assert.ok(compile(source(wrapper))[0]?.diagnostics.some((d) => d.code === nesting))
  const [native] = compileNative(source(wrapper))
  assert.ok(native)
  assert.match(native.jsx, /accessible=\{false\}/)
  assert.ok(!native.diagnostics.some((d) => d.code === nesting))
  const input = source(`<Button onPress={outer}>${wrapper}</Button>`)
  assert.ok(
    compileNative(input)[0]?.diagnostics.some(
      (d) => d.code === nesting && input.slice(d.spanStart, d.spanEnd) === action,
    ),
  )
})

test('an explicit opt-out after a spread preserves independent role checks', () => {
  const input = source(
    `<Pressable {...props} accessible={false} onPress={go}>${action}</Pressable>`,
  )
  const [native] = compileNative(input)
  assert.ok(native)
  assert.ok(!native.diagnostics.some((d) => d.code === nesting))
  assert.ok(native.diagnostics.some((d) => d.code === 'A11Y_INTERACTIVE_WITHOUT_ROLE'))
})

test('a role chosen at run time is missing only when a choice can leave it out', () => {
  const missing = (props: string) =>
    [compile, compileNative].map((run) => {
      const [out] = run(source(`<Pressable onPress={go} ${props} />`))
      assert.ok(out, props)
      return out.diagnostics.some((d) => d.code === 'A11Y_INTERACTIVE_WITHOUT_ROLE')
    })
  for (const props of [
    "accessibilityRole={radio ? 'radio' : 'checkbox'}",
    "role={radio ? 'radio' : 'checkbox'}",
    "accessibilityRole={(radio ? 'radio' : many ? 'checkbox' : 'switch') as Role}",
  ]) {
    assert.deepEqual(missing(props), [false, false], props)
  }
  for (const props of [
    "accessibilityRole={radio ? 'radio' : undefined}",
    "accessibilityRole={radio ? 'radio' : ''}",
    "accessibilityRole={radio ? 'radio' : 'none'}",
    "role={radio ? 'radio' : 'presentation'}",
    "accessibilityRole={radio ? 'radio' : other}",
    "accessibilityRole={radio ? 'radio' : 'chekbox'}",
    // Emitted as written, where Android has no such accessibilityRole.
    "accessibilityRole={radio ? 'radio' : 'option'}",
    "accessibilityRole={radio && 'radio'}",
    "accessibilityRole={radio ? 'radio' : 'checkbox'} accessibilityRole={other}",
    "accessibilityRole={radio ? 'radio' : 'checkbox'} role={other}",
  ]) {
    assert.deepEqual(missing(props), [true, true], props)
  }
  // Web leaves an element with a spread to the runtime Pressable and has
  // never reported its role; Native still cannot tell what the spread holds.
  assert.deepEqual(missing("accessibilityRole={radio ? 'radio' : 'checkbox'} {...rest}"), [
    false,
    true,
  ])
})

test('a role chosen at run time is emitted, not reduced to one role', () => {
  const role = "radio ? 'radio' : 'checkbox'"
  const input = source(`<Pressable onPress={go} accessibilityRole={${role}} />`)
  for (const run of [compile, compileNative]) {
    const [out] = run(input)
    assert.ok(out?.jsx.includes(role), out?.jsx)
  }
})

test('Native module analysis keeps explicit diagnostics separate from implicit labels', () => {
  const input = source(
    '<View accessible accessibilityLabel="Card"><View role="generic" accessibilityLabel="Explicit" /></View>',
  )
  const result = createCompiler().compileNativeModule(input)
  const warnings = result.components.flatMap((c) => c.diagnostics).filter((d) => d.code === name)
  assert.equal(warnings.length, 1)
  assert.match(input.slice(warnings[0]!.spanStart, warnings[0]!.spanEnd), /^<View role="generic"/)
})

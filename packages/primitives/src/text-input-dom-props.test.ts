import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { hozoTextInputDomProps } from './generated/text-input-dom-props.ts'
import { HozoTextInput, type HozoTextInputProps } from './text-input.ts'

// #1118: a compiled TextInput receives its spread in the primitive's words.
const props = {
  value: 'hi',
  placeholder: 'Email',
  maxLength: 40,
  accessibilityLabel: 'Email',
  accessibilityHint: 'For the receipt',
  accessibilityLabelledBy: 'email-label',
  testID: 'email',
  nativeID: 'email-input',
  editable: false,
  autoCorrect: false,
  keyboardType: 'email-address',
  returnKeyType: 'next',
  secureTextEntry: true,
  placeholderTextColor: '#999',
  cursorColor: '#f00',
  'data-step': '2',
  onChangeText: () => {},
}

const attributes = (html: string | undefined) =>
  [...(html ?? '').matchAll(/ ([\w-]+)="([^"]*)"/g)].map(([, n, v]) => `${n}=${v}`).sort()

test('the compiled <input> matches the uncompiled TextInput for the same props', () => {
  const compiled = renderToStaticMarkup(createElement('input', hozoTextInputDomProps(props)))
  const fallback = renderToStaticMarkup(createElement(HozoTextInput, props))
  assert.deepEqual(attributes(compiled), attributes(fallback))
})

test('the compiled <textarea> matches the uncompiled multiline TextInput', () => {
  const multiline = { ...props, multiline: true, numberOfLines: 4 }
  const compiled = renderToStaticMarkup(
    createElement('textarea', hozoTextInputDomProps(multiline, true)),
  )
  const fallback = renderToStaticMarkup(createElement(HozoTextInput, multiline))
  assert.deepEqual(attributes(compiled), attributes(fallback))
})

test('explicit and spread caret colors share one style with the field', () => {
  const base = {
    style: [{ color: 'red' }, [false as const, { marginTop: 4, caretColor: 'purple' }]],
  }
  const before = { cursorColor: 'green', selectionColor: 'blue' }
  const after = { style: { color: 'black' }, cursorColor: undefined }
  const cases: { input: HozoTextInputProps; css: string }[] = [
    {
      input: { ...base, selectionColor: 'blue' },
      css: 'color:red;margin-top:4px;caret-color:blue',
    },
    {
      input: { ...base, ...before, selectionColor: 'orange' },
      css: 'color:red;margin-top:4px;caret-color:green',
    },
    { input: { ...base, ...before, ...after }, css: 'color:black;caret-color:blue' },
    { input: base, css: 'color:red;margin-top:4px;caret-color:purple' },
  ]
  for (const multiline of [false, true]) {
    for (const { input, css } of cases) {
      const compiled = renderToStaticMarkup(
        createElement(multiline ? 'textarea' : 'input', hozoTextInputDomProps(input, multiline)),
      )
      const fallback = renderToStaticMarkup(createElement(HozoTextInput, { ...input, multiline }))
      assert.ok(attributes(compiled).includes(`style=${css}`), compiled)
      assert.deepEqual(attributes(compiled), attributes(fallback))
    }
  }
})

test('an input id survives when nativeID is absent or undefined; a supplied nativeID still wins', () => {
  const cases: [{ id: string; nativeID?: string }, string][] = [
    [{ id: 'field-control' }, 'field-control'],
    [{ id: 'field-control', nativeID: undefined }, 'field-control'],
    [{ id: 'field-control', nativeID: 'explicit-native-id' }, 'explicit-native-id'],
  ]
  for (const multiline of [false, true]) {
    for (const [ids, expected] of cases) {
      const compiled = renderToStaticMarkup(
        createElement(multiline ? 'textarea' : 'input', hozoTextInputDomProps(ids, multiline)),
      )
      const fallback = renderToStaticMarkup(createElement(HozoTextInput, { ...ids, multiline }))
      assert.equal(/\sid="([^"]+)"/.exec(fallback)?.[1], expected)
      assert.deepEqual(attributes(compiled), attributes(fallback))
    }
  }
})

test('typing calls onChangeText with the text, and onChange with the event', () => {
  const seen: unknown[] = []
  const dom = hozoTextInputDomProps({
    onChange: (event: unknown) => seen.push(event),
    onChangeText: (text: string) => seen.push(text),
  }) as { onChange(event: unknown): void; onChangeText?: unknown }
  const event = { currentTarget: { value: 'abc' } }
  dom.onChange(event)
  assert.deepEqual(seen, [event, 'abc'])
  assert.equal(dom.onChangeText, undefined)
})

test('an undefined onChangeText does not throw when typed into', () => {
  const dom = hozoTextInputDomProps({ onChangeText: undefined }) as unknown as {
    onChange(event: unknown): void
  }
  dom.onChange({ currentTarget: { value: 'a' } })
})

test('Enter submits a single line, and only with blurOnSubmit on a textarea', () => {
  const submitted: string[] = []
  const onSubmitEditing = (e: { nativeEvent: { text: string } }) =>
    submitted.push(e.nativeEvent.text)
  const press = (dom: unknown) =>
    (dom as { onKeyDown(e: unknown): void }).onKeyDown({
      key: 'Enter',
      currentTarget: { value: 'x', blur() {} },
    })
  press(hozoTextInputDomProps({ onSubmitEditing }))
  press(hozoTextInputDomProps({ onSubmitEditing }, true))
  press(hozoTextInputDomProps({ onSubmitEditing, blurOnSubmit: true }, true))
  assert.deepEqual(submitted, ['x', 'x'])
})

test('Enter that an IME takes is not a submit, in either of the two ways a browser says so', () => {
  const submitted: unknown[] = []
  const dom = hozoTextInputDomProps({ onSubmitEditing: () => submitted.push(1) }) as unknown as {
    onKeyDown(e: unknown): void
  }
  const enter = { key: 'Enter', currentTarget: { value: 'x', blur() {} } }
  dom.onKeyDown({ ...enter, nativeEvent: { isComposing: true } })
  // Safari: after the composition has ended.
  dom.onKeyDown({ ...enter, keyCode: 229, nativeEvent: { isComposing: false } })
  assert.deepEqual(submitted, [])
  dom.onKeyDown({ ...enter, keyCode: 13, nativeEvent: { isComposing: false } })
  assert.deepEqual(submitted, [1])
})

test('onKeyPress hears every key from keydown, Escape included, as the uncompiled TextInput does', () => {
  // #2660: the compiled field now hands its named onKeyPress here too.
  const keys: string[] = []
  const dom = hozoTextInputDomProps({ onKeyPress: (e: { key: string }) => keys.push(e.key) }) as {
    onKeyDown(e: unknown): void
    onKeyPress?: unknown
  }
  for (const key of ['a', 'Escape', 'ArrowDown', 'Enter'])
    dom.onKeyDown({ key, currentTarget: { value: '', blur() {} } })
  assert.deepEqual(keys, ['a', 'Escape', 'ArrowDown', 'Enter'])
  assert.equal(dom.onKeyPress, undefined)
})

test('keys the spread does not hold are not set, so explicit attributes survive it', () => {
  assert.deepEqual(Object.keys(hozoTextInputDomProps({ className: 'x' })), ['className'])
  assert.equal(hozoTextInputDomProps(undefined), undefined)
})

test("React Native's own accessibility props leave a TextInput's spread (#2674)", () => {
  const out = hozoTextInputDomProps({
    accessible: true,
    accessibilityActions: [{ name: 'increment' }],
    onAccessibilityAction: () => {},
    accessibilityLabel: 'Amount',
  }) as Record<string, unknown>
  assert.deepEqual(Object.keys(out), ['aria-label'])
})

test("the value-level TextInput takes React Native's accessibility props and writes none", () => {
  const html = renderToStaticMarkup(
    createElement(HozoTextInput, {
      accessible: true,
      accessibilityActions: [{ name: 'increment', label: 'Increase Amount' }],
      onAccessibilityAction: () => {},
      accessibilityLabel: 'Amount',
    }),
  )
  assert.equal(html, '<input aria-label="Amount"/>')
})

test('a runtime React Native role still translates in the merged props', () => {
  assert.deepEqual(hozoTextInputDomProps({ accessibilityRole: 'search' }), { role: 'searchbox' })
  assert.deepEqual(hozoTextInputDomProps({ accessibilityRole: 'search', role: 'textbox' }), {
    role: 'textbox',
  })
})

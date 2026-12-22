/**
 * What `PasswordInput` needs of the Native `Form` (#2931): a submission hides
 * the password. The Web half, and `SearchInput`, are asked of Chrome in
 * `examples/storybook-demo/scripts/password-search-input.test.mjs`.
 */

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const {
  HozoForm,
  hozoFieldKey,
  useFormSubmit,
  usePasswordReveal,
} = require('../../form/src/index.native.ts')

test('a Native form hides a shown password before its onSubmit', () => {
  // biome-ignore lint/suspicious/noExplicitAny: the test renderer has no types here
  let now: any
  let submit = () => {}
  let submissions = 0
  function Probe() {
    now = usePasswordReveal()
    submit = useFormSubmit()
    return null
  }
  // biome-ignore lint/suspicious/noExplicitAny: as above
  let tree: any
  renderer.act(() => {
    tree = renderer.create(
      react.createElement(HozoForm, { onSubmit: () => submissions++ }, react.createElement(Probe)),
    )
  })
  assert.equal(now.shown, false)
  renderer.act(() => now.toggle())
  assert.equal(now.shown, true)
  renderer.act(() => submit())
  assert.equal(now.shown, false)
  assert.equal(submissions, 1)
  // Gone with its field: a later submission finds no listener.
  renderer.act(() => tree.unmount())
})

test('a key is read from the event React Native sends', () => {
  assert.equal(hozoFieldKey({ nativeEvent: { key: 'Escape' } }), 'Escape')
  assert.equal(hozoFieldKey({}), undefined)
})

test('onSearch gets the text the keyboard submitted, before it is rendered', () => {
  // Measured on Android: autocorrect turned "hozo" into "Hozo" and submitted
  // in one step, and `onSearch` was given the text of the last render.
  const { HozoSearchInput } = require('../../ui/src/search-input.tsx')
  const seen: string[] = []
  // biome-ignore lint/suspicious/noExplicitAny: as above
  let tree: any
  renderer.act(() => {
    tree = renderer.create(
      react.createElement(HozoSearchInput, {
        accessibilityLabel: 'Search',
        defaultValue: 'hozo',
        onSearch: (text: string) => seen.push(text),
      }),
    )
  })
  renderer.act(() => {
    const [field] = tree.root.findAll(
      // biome-ignore lint/suspicious/noExplicitAny: as above
      (node: any) => typeof node.type === 'string' && node.props.onSubmitEditing,
    )
    field.props.onSubmitEditing({ nativeEvent: { text: 'Hozo' } })
  })
  assert.deepEqual(seen, ['Hozo'])
})

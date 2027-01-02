import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { Button, type ButtonProps, IconButton } from './index.ts'

const Mark = ({ size }: { size?: number }) => createElement('i', { 'data-size': size })
const html = (props: ButtonProps = {}) =>
  renderToStaticMarkup(createElement(Button, { icon: createElement(Mark), ...props }, 'Save'))
const size = (markup: string) => Number(/data-size="(\d+)"/.exec(markup)?.[1])

// Nothing compiles the package here, so that the icon is hidden is asked where
// something does: `native-icon-colour.test.ts` and the Storybook utterances.
test('it is before the text, after it, or above it', () => {
  for (const href of [undefined, '/'])
    for (const tone of ['accent', 'neutral', 'quiet', 'danger'] as const) {
      assert.match(html({ tone, href }), /<\/i><\/div>Save<\/(a|button)>/)
      assert.match(html({ tone, href, iconPosition: 'end' }), /">Save<div [^>]*><i /)
      const top = html({ tone, href, iconPosition: 'top' })
      assert.match(top, /<\/i><\/div>Save<\/(a|button)>/)
      assert.match(top.split('</style>')[1] ?? '', /flex-col/)
    }
})

test('the button sets its size, and one it has already stays', () => {
  assert.equal(size(html()), 18)
  assert.equal(size(html({ size: 'sm' })), 16)
  assert.equal(size(html({ shape: 'pill' })), 20)
  assert.equal(size(html({ icon: createElement(Mark, { size: 30 }) })), 30)
  const alone = { accessibilityLabel: 'Close', icon: createElement(Mark) }
  assert.equal(size(renderToStaticMarkup(createElement(IconButton, alone))), 20)
  // A host element has no such prop, and would print it.
  assert.doesNotMatch(html({ icon: createElement('svg') }), /<svg [^>]*size=/)
})

test('the data of an icon is drawn, hidden, at the size the button sets', () => {
  const icon = [['path', { d: 'M5 12h14' }]] as const
  assert.match(
    html({ icon }),
    /<svg [^>]*width="18" height="18"[^>]*aria-hidden="true"[^>]*><path d="M5 12h14"><\/path><\/svg><\/div>Save/,
  )
  const alone = { accessibilityLabel: 'Close', icon }
  assert.match(renderToStaticMarkup(createElement(IconButton, alone)), /<svg [^>]*width="20"/)
})

test('no icon is no icon', () => {
  for (const icon of [undefined, null, false] as const)
    assert.match(html({ icon }), /">Save<\/button>/)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { Button, type ButtonProps, IconButton, type IconButtonProps } from './index.ts'

const classes = (html: string) => (/class="([^"]*)"/.exec(html)?.[1] ?? '').split(/\s+/)
const icon = (props: Partial<IconButtonProps> = {}) =>
  renderToStaticMarkup(
    createElement(IconButton, {
      accessibilityLabel: 'Close',
      icon: [['path', { d: 'M0 0' }]],
      ...props,
    }),
  )
const button = (props: ButtonProps = {}) =>
  renderToStaticMarkup(createElement(Button, props, 'Close'))

// What makes one a square for an icon and the other a box for words.
const SHAPE = /^(p|px|py|gap|size|rounded|shrink)-|^text-(sm|base)$/

test('an IconButton looks like the Button of the same tone', () => {
  for (const tone of ['accent', 'neutral', 'quiet', 'danger'] as const)
    for (const href of [undefined, '/']) {
      const look = (html: string) =>
        classes(html)
          .filter((name) => !SHAPE.test(name))
          .sort()
      assert.deepEqual(look(icon({ tone, href })), look(button({ tone, href })), tone)
    }
})

test('its name is its label, as a button and as a link', () => {
  assert.match(icon(), /<button [^>]*aria-label="Close"/)
  assert.match(icon({ href: '/' }), /<a [^>]*aria-label="Close"/)
  assert.match(icon({ disabled: true }), /<button [^>]*disabled=""/)
  // @ts-expect-error -- an icon alone has no name.
  const unnamed: IconButtonProps = { icon: [] }
  assert.ok(unnamed)
})

test('size and shape pick one class each', () => {
  for (const [props, size, corner] of [
    [{}, 'size-11', 'rounded-hozo-control'],
    [{ size: 'sm', shape: 'round' }, 'size-9', 'rounded-full'],
  ] as const) {
    const list = classes(icon(props)).filter((name) => /^(size|rounded)-/.test(name))
    assert.deepEqual(list, [size, corner])
  }
  assert.ok(classes(icon({ className: 'mine' })).includes('mine'))
})

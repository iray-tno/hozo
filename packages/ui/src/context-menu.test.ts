/**
 * ContextMenu (#2657): a look over `@hozo/patterns`' context menu. Closed,
 * it is only the region the caller gave it -- no role, no tab stop, no menu
 * in the page -- since a context menu must not change what it belongs to.
 * What it opens is checked in a browser and in Storybook.
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { ContextMenu } from './index.ts'

test('closed, a context menu is the region and nothing else', () => {
  const html = renderToStaticMarkup(
    h(
      ContextMenu,
      { items: [{ label: 'Copy' }], accessibilityLabel: 'Actions', className: 'rounded' },
      h('p', null, 'Invoice 1042'),
    ),
  )
  assert.equal(html, '<div class="rounded"><p>Invoice 1042</p></div>')
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Breadcrumb } from './index.ts'

test('UI Breadcrumb styles the labels without taking ownership of links or current-page semantics', () => {
  const html = renderToStaticMarkup(
    createElement(Breadcrumb, {
      ancestors: [{ label: 'Docs', href: '/docs' }],
      current: 'Navigation',
    }),
  )
  assert.match(html, /<nav aria-label="Breadcrumb"/)
  assert.match(html, /<a [^>]*href="\/docs"[^>]*>.*text-hozo-accent-text[^>]*>Docs.*<\/a>/)
  assert.match(html, /aria-hidden="true">.*text-hozo-text-subtle[^>]*>\//)
  assert.match(html, /aria-current="page"[^>]*>.*text-hozo-text[^>]*>Navigation/)
  assert.equal(html.match(/<a\b/g)?.length, 1)
})

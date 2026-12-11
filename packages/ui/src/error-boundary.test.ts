import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { HozoI18nProvider } from '@hozo/core'
import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { HozoErrorBoundary, HozoErrorFallback } from './error-boundary.tsx'

const testRenderer = createRequire(new URL('../../core/package.json', import.meta.url))(
  'react-test-renderer',
) as {
  act(callback: () => void | Promise<void>): Promise<void>
  create(element: unknown): { toJSON(): unknown }
}
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const reset = () => {}

test('the fallback is an assertive alert on the theme tokens, with a real Try again', () => {
  const html = renderToStaticMarkup(
    createElement(HozoErrorFallback, { error: new Error('boom'), reset }),
  )
  assert.match(html, /role="alert"/)
  assert.match(html, /<h2[^>]*>Something went wrong<\/h2>/)
  assert.match(html, /bg-hozo-surface/)
  assert.match(html, /<button[^>]*type="button"[^>]*>Try again<\/button>/)
  // What was thrown stays out unless asked for.
  assert.doesNotMatch(html, /boom/)
})

test('every string is replaceable, translatable, and more actions go beside Try again', () => {
  const own = renderToStaticMarkup(
    createElement(HozoErrorFallback, {
      error: new Error('boom'),
      reset,
      title: 'This page could not be shown',
      retryLabel: 'Reload the page',
      details: true,
      actions: createElement('a', { href: '/' }, 'Go home'),
    }),
  )
  assert.match(own, /This page could not be shown/)
  assert.match(own, /Reload the page<\/button><a href="\/">Go home<\/a>/)
  assert.match(own, /Error: boom/)
  const translated = renderToStaticMarkup(
    createElement(
      HozoI18nProvider,
      { value: { translate: (key: string) => `[${key}]` } },
      createElement(HozoErrorFallback, { error: 'x', reset }),
    ),
  )
  assert.match(translated, /\[hozo\.errorBoundary\.title\]/)
  assert.match(translated, /\[hozo\.errorBoundary\.message\]/)
  assert.match(translated, /\[hozo\.errorBoundary\.retry\]/)
})

function Broken(): ReactNode {
  throw new Error('boom')
}

const text = (node: unknown): string =>
  node == null
    ? ''
    : typeof node === 'string'
      ? node
      : Array.isArray(node)
        ? node.map(text).join('')
        : ((node as { children?: unknown[] }).children ?? []).map(text).join('')

test('the boundary falls back to the themed fallback, and still reports to onError', async (t) => {
  t.mock.method(console, 'error', () => {})
  const caught: unknown[] = []
  let out: { toJSON(): unknown } | undefined
  await testRenderer.act(() => {
    out = testRenderer.create(
      createElement(
        HozoErrorBoundary,
        { onError: (error: unknown) => caught.push(error) },
        createElement(Broken),
      ),
    )
  })
  assert.match(text(out?.toJSON()), /Something went wrong[\s\S]*Try again/)
  assert.equal(caught.length, 1)
  // A fallback the caller passes still wins.
  await testRenderer.act(() => {
    out = testRenderer.create(
      createElement(HozoErrorBoundary, { fallback: 'own' }, createElement(Broken)),
    )
  })
  assert.equal(out?.toJSON(), 'own')
  // And null is a fallback that shows nothing, not a missing one.
  await testRenderer.act(() => {
    out = testRenderer.create(
      createElement(HozoErrorBoundary, { fallback: null }, createElement(Broken)),
    )
  })
  assert.equal(out?.toJSON(), null)
})

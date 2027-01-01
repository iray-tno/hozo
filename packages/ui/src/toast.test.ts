/**
 * Toaster (#2657): a look over `@hozo/patterns`' toast viewport. The queue,
 * the clock and the announcing are tested with the pattern; what is checked
 * here is that the look reaches the list, and that the live regions are in
 * the page before any toast is, which a region has to be to be heard.
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import * as patterns from '@hozo/patterns'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { Toaster, ToastProvider, useToast } from './index.ts'

test('an empty toaster already has both live regions, and its landmark is a closed popover', () => {
  const html = renderToStaticMarkup(h(ToastProvider, null, h(Toaster)))
  assert.match(html, /<div role="status"/)
  assert.match(html, /<div role="alert"/)
  // A closed manual popover: hidden until it holds a toast, then top layer.
  assert.match(html, /<section aria-label="Notifications" popover="manual"/)
})

test('the list gets the look, then the caller’s classes', () => {
  const html = renderToStaticMarkup(
    h(ToastProvider, null, h(Toaster, { className: 'bottom-8', accessibilityLabel: 'Updates' })),
  )
  assert.match(html, /aria-label="Updates"/)
  const list = /<ol tabindex="-1" class="([^"]+)"/.exec(html)?.[1] ?? ''
  // `absolute` is React Native's, which has no `fixed`.
  assert.ok(list.startsWith('absolute web:fixed '), list)
  assert.ok(list.endsWith(' bottom-8'), list)
})

test('ToastProvider and useToast are the pattern’s own', () => {
  assert.equal(ToastProvider, patterns.ToastProvider)
  assert.equal(useToast, patterns.useToast)
})

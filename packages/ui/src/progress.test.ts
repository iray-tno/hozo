/**
 * Progress and Spinner (#2657): what a reader is told is the part to keep --
 * a progress bar with a name, a value only when one is known, and a spinner
 * that is either named or silent.
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import { HozoI18nProvider } from '@hozo/core'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { Progress, Spinner } from './index.ts'

const first = (html: string) => /<div\b[^>]*>/.exec(html)?.[0] ?? ''

test('a determinate Progress is a named progressbar with a whole-percent value and a fill that wide', () => {
  const html = renderToStaticMarkup(
    createElement(Progress, { value: 1, max: 3, accessibilityLabel: 'Uploading photo.jpg' }),
  )
  const root = first(html)
  assert.match(root, /role="progressbar"/)
  assert.match(root, /aria-label="Uploading photo.jpg"/)
  assert.match(root, /aria-valuemin="0"/)
  assert.match(root, /aria-valuemax="100"/)
  assert.match(root, /aria-valuenow="33"/)
  assert.match(html, /width:33%/)
})

test('a value outside its range is clamped, not drawn past the track', () => {
  const over = renderToStaticMarkup(
    createElement(Progress, { value: 140, accessibilityLabel: 'x' }),
  )
  assert.match(first(over), /aria-valuenow="100"/)
  assert.match(over, /width:100%/)
  const under = renderToStaticMarkup(
    createElement(Progress, { value: -5, accessibilityLabel: 'x' }),
  )
  assert.match(first(under), /aria-valuenow="0"/)
})

test('without a value it is busy: no value is read and the fill pulses only when motion is allowed', () => {
  const html = renderToStaticMarkup(createElement(Progress, { accessibilityLabel: 'Syncing' }))
  assert.match(first(html), /role="progressbar"/)
  assert.doesNotMatch(html, /aria-valuenow/)
  assert.match(html, /motion-safe:animate-pulse/)
  assert.doesNotMatch(html, /[\s"]animate-pulse/)
})

test('a Spinner is named "Loading" unless told otherwise, translatably, and silent when decorative', () => {
  const plain = renderToStaticMarkup(createElement(Spinner))
  assert.match(first(plain), /role="progressbar"/)
  assert.match(first(plain), /aria-label="Loading"/)
  assert.match(plain, /motion-safe:animate-spin/)

  const named = renderToStaticMarkup(createElement(Spinner, { accessibilityLabel: 'Saving' }))
  assert.match(first(named), /aria-label="Saving"/)

  const translated = renderToStaticMarkup(
    createElement(
      HozoI18nProvider,
      {
        value: {
          translate: (key: string, _: unknown, fallback: string) =>
            key === 'hozo.spinner.label' ? '読み込み中' : fallback,
        },
      },
      createElement(Spinner),
    ),
  )
  assert.match(translated, /aria-label="読み込み中"/)

  const quiet = renderToStaticMarkup(createElement(Spinner, { decorative: true }))
  assert.doesNotMatch(quiet, /role=|aria-label=/)
})

test('each Spinner size is its own ring', () => {
  const size = (s: 'sm' | 'md' | 'lg') =>
    renderToStaticMarkup(createElement(Spinner, { size: s })).match(/\bsize-(\d+)\b/)?.[1]
  assert.deepEqual([size('sm'), size('md'), size('lg')], ['4', '6', '10'])
})

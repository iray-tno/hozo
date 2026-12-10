/**
 * Carousel (#2657): a look over `@hozo/patterns`' carousel. On the server
 * the first slide is drawn and the rest are present but hidden, so a page
 * rendered there has every slide's content and shows one. Moving between
 * them is checked in a browser and in Storybook.
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { Carousel } from './index.ts'

test('a carousel draws its first slide, names the rest and disables previous', () => {
  const html = renderToStaticMarkup(
    h(Carousel, { accessibilityLabel: 'Featured' }, h('p', null, 'One'), h('p', null, 'Two')),
  )
  assert.match(html, /^<section aria-roledescription="carousel" aria-label="Featured"/)
  assert.match(html, /aria-label="Previous slide" disabled=""/)
  assert.match(html, /<span aria-hidden="true" class="[^"]*">1 \/ 2<\/span>/)
  assert.match(
    html,
    /role="group" aria-roledescription="slide" aria-label="1 of 2" class="[^"]*"><p>One<\/p>/,
  )
  assert.match(html, /aria-label="2 of 2" hidden="" class="[^"]*" style="display:none"><p>Two<\/p>/)
})

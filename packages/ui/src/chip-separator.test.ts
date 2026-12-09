/**
 * Chip and Separator (#2657): the looks are class lists over components
 * that already own the meaning, so what is checked is that each list lands
 * on the element it is for and the meaning underneath is left alone.
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { Chip, Separator } from './index.ts'

const tags = (html: string, name: string) =>
  Array.from(html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'g')), ([tag]) => tag)
const classes = (tag = '') => (/class="([^"]*)"/.exec(tag)?.[1] ?? '').split(/\s+/)

test('a selectable Chip is a toggle whose chosen look follows aria-pressed', () => {
  const html = renderToStaticMarkup(createElement(Chip, { defaultSelected: true }, 'Open now'))
  const [toggle] = tags(html, 'button')
  assert.match(toggle ?? '', /aria-pressed="true"/)
  const list = classes(toggle)
  // The chosen colour is a variant, since `defaultSelected` leaves no prop
  // here to read it from.
  assert.ok(list.includes('aria-pressed:bg-hozo-accent-subtle'), list.join(' '))
  assert.ok(list.includes('focus-visible:outline-hozo-focus'), 'no ring on the toggle')
})

test("a removable Chip's remove button gets its own 24px target and ring", () => {
  const html = renderToStaticMarkup(
    createElement(Chip, { onRemove: () => {}, className: 'extra' }, 'Remote'),
  )
  const buttons = tags(html, 'button')
  assert.equal(buttons.length, 1, html)
  const list = classes(buttons[0])
  assert.ok(list.includes('size-6'), list.join(' '))
  assert.ok(list.includes('focus-visible:outline-hozo-focus'))
  assert.match(buttons[0] ?? '', /aria-label="Remove Remote"/)
  // The caller's class is added to the pill, after the look.
  assert.match(html, /class="[^"]*rounded-full[^"]*\bextra"/)
})

test('a Separator is a rule in either orientation, and silent when decorative', () => {
  const across = renderToStaticMarkup(createElement(Separator))
  assert.match(across, /^<hr /)
  assert.ok(classes(across).includes('h-px'))
  assert.match(across, /role="separator"/)

  const upright = renderToStaticMarkup(createElement(Separator, { orientation: 'vertical' }))
  assert.match(upright, /aria-orientation="vertical"/)
  assert.ok(classes(upright).includes('w-px') && classes(upright).includes('self-stretch'))
  assert.ok(!classes(upright).includes('h-px'))

  const quiet = renderToStaticMarkup(createElement(Separator, { decorative: true }))
  assert.match(quiet, /role="none"/)
  assert.match(quiet, /aria-hidden="true"/)
})

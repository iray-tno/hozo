/**
 * NumberInput (#2657): a spinbutton with a step down and a step up. What is
 * checked is the value rules -- clamping, rounding to the step, what counts
 * as a number -- and that the field is a named spinbutton carrying its value
 * and bounds, with each button named for the field and disabled at its bound.
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { hozoNumberInputValue, hozoParseNumber, NumberInput } from './index.ts'
import { numberInputActionSteps } from './number-input.tsx'

test('a value is clamped to the bounds and rounded to the step’s precision', () => {
  assert.equal(hozoNumberInputValue(12, { min: 0, max: 10 }), 10)
  assert.equal(hozoNumberInputValue(-3, { min: 0, max: 10 }), 0)
  assert.equal(hozoNumberInputValue(0.1 + 0.2, { step: 0.1 }), 0.3)
  assert.equal(hozoNumberInputValue(2.4, {}), 2, 'a whole step rounds to a whole number')
})

test('typed text is a number, nothing, or not a number', () => {
  assert.equal(hozoParseNumber(' 42 '), 42)
  assert.equal(hozoParseNumber('-1.5'), -1.5)
  assert.equal(hozoParseNumber('−1.5'), -1.5, 'a typographic minus')
  assert.equal(hozoParseNumber('2,5'), 2.5, 'a decimal comma')
  assert.equal(hozoParseNumber('.5'), 0.5)
  assert.equal(hozoParseNumber(''), null, 'empty is no number, not zero')
  assert.equal(hozoParseNumber('-'), undefined)
  assert.equal(hozoParseNumber('1e3'), undefined)
  assert.equal(hozoParseNumber('12abc'), undefined)
})

test('the field is a named spinbutton with its value and bounds', () => {
  const html = renderToStaticMarkup(
    h(NumberInput, { accessibilityLabel: 'Quantity', defaultValue: 2, min: 1, max: 9 }),
  )
  assert.match(html, /role="spinbutton"/)
  assert.match(html, /aria-label="Quantity"/)
  assert.match(html, /aria-valuenow="2"/)
  assert.match(html, /aria-valuemin="1"/)
  assert.match(html, /aria-valuemax="9"/)
  assert.match(html, /value="2"/)
  assert.match(html, /aria-label="Decrease Quantity"/)
  assert.match(html, /aria-label="Increase Quantity"/)
})

test('a button at its bound is disabled; an empty field has no value', () => {
  const atMax = renderToStaticMarkup(
    h(NumberInput, { accessibilityLabel: 'Guests', value: 4, max: 4 }),
  )
  assert.match(
    atMax,
    /<button[^>]*disabled=""[^>]*aria-label="Increase Guests"|<button[^>]*aria-label="Increase Guests"[^>]*disabled=""/,
  )
  assert.doesNotMatch(
    atMax,
    /disabled=""[^>]*aria-label="Decrease Guests"|aria-label="Decrease Guests"[^>]*disabled=""/,
  )

  const empty = renderToStaticMarkup(h(NumberInput, { accessibilityLabel: 'Guests' }))
  assert.doesNotMatch(empty, /aria-valuenow/)
  assert.match(empty, /value=""/)
})

test('a step of 0.5 shows its precision', () => {
  const html = renderToStaticMarkup(
    h(NumberInput, { accessibilityLabel: 'Hours', defaultValue: 1, step: 0.5 }),
  )
  assert.match(html, /value="1.0"/)
  assert.match(html, /inputMode="decimal"/)
})

test('a reader’s increment and decrement step the value, and stay off the Web’s input', () => {
  assert.equal(numberInputActionSteps('increment'), 1)
  assert.equal(numberInputActionSteps('decrement'), -1)
  assert.equal(numberInputActionSteps('activate'), 0, 'any other action moves nothing')
  const html = renderToStaticMarkup(
    h(NumberInput, { accessibilityLabel: 'Guests', defaultValue: 2 }),
  )
  // React Native's vocabulary; the DOM has no such attribute (#2676).
  assert.doesNotMatch(html, /accessibilityactions|onaccessibilityaction/i)
})

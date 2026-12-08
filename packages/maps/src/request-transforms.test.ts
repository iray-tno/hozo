import assert from 'node:assert/strict'
import test from 'node:test'
import { applyRequestTransforms, checkRequestTransforms } from './request-transforms.js'

test('URL rewrites apply in order, each to what the last one left, replacing every match', () => {
  const { url } = applyRequestTransforms(
    [
      { type: 'url', find: 'http://', replace: 'https://' },
      // Sees the https URL the rule above produced.
      { type: 'url', match: '^https://tiles\\.', find: '(\\d+)', replace: 'z$1' },
    ],
    'http://tiles.example.test/3/4/5.pbf',
  )
  assert.equal(url, 'https://tiles.example.test/z3/z4/z5.pbf')
})

test('query parameters come after rewrites and replace a value already there', () => {
  const { url } = applyRequestTransforms(
    [
      { type: 'searchParam', match: 'example', name: 'key', value: 'abc' },
      { type: 'url', find: 'old\\.example', replace: 'new.example' },
      { type: 'searchParam', match: 'other', name: 'skipped', value: '1' },
    ],
    'https://old.example.test/style.json?key=stale',
  )
  assert.equal(url, 'https://new.example.test/style.json?key=abc')
})

test('headers are set where their match is found in the final URL', () => {
  const { headers } = applyRequestTransforms(
    [
      { type: 'header', name: 'X-All', value: '1' },
      { type: 'header', match: 'tiles', name: 'Authorization', value: 'Bearer t' },
      { type: 'header', match: 'glyphs', name: 'X-Glyphs', value: '1' },
    ],
    'https://tiles.example.test/1/2/3.png',
  )
  assert.deepEqual(headers, { 'X-All': '1', Authorization: 'Bearer t' })
})

test('a rewrite that makes an invalid URL is skipped, as the binding skips it', () => {
  const { url } = applyRequestTransforms(
    [{ type: 'url', find: '^https://', replace: '' }],
    'https://example.test/a',
  )
  assert.equal(url, 'https://example.test/a')
})

test('patterns with JavaScript flags are refused, since the binding cannot take them', () => {
  assert.throws(
    () => checkRequestTransforms([{ type: 'header', match: /tiles/i, name: 'a', value: 'b' }]),
    /\/tiles\/i has flags; write them inline/,
  )
  assert.doesNotThrow(() =>
    checkRequestTransforms([{ type: 'url', match: /tiles/, find: 'a', replace: 'b' }]),
  )
})

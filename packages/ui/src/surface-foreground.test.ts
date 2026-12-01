/**
 * A surface that paints its own background paints its own text, too.
 *
 * `bg-hozo-surface` turns dark in dark mode. A surface that changes the
 * background and leaves the foreground to whatever the page set gives text
 * that sets no colour of its own (a chart's `currentColor` legend and axes,
 * an SVG icon, a bare `Text`) the page's colour, and a page that set none
 * gives black: 1.14:1 on a dark `Card` (#2504). Dialog, Drawer and Popover
 * already set theirs; this keeps the rest from drifting back.
 *
 * Read from the source, not rendered: the class strings are constants, and
 * a surface is any of them that sets the surface background with a
 * surface's radius. A radio dot or a slider thumb has the background and no
 * text to colour.
 */

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const SOURCE = path.resolve('src')

test('every surface with a themed background sets a text colour', () => {
  const bare: string[] = []
  let surfaces = 0
  for (const file of readdirSync(SOURCE)) {
    if (!file.endsWith('.tsx') || file.includes('.test')) continue
    const source = readFileSync(path.join(SOURCE, file), 'utf8')
    for (const [, classes = ''] of source.matchAll(
      /'([^'\n]*\bbg-hozo-surface(?![-\w])[^'\n]*)'/g,
    )) {
      if (!/\brounded(?:-[trbl]{1,2})?-hozo-(?:panel|surface)\b/.test(classes)) continue
      surfaces++
      if (!/(?:^|\s)text-hozo-/.test(classes)) bare.push(`${file}: ${classes}`)
    }
  }
  // A count of zero would pass for the wrong reason.
  assert.ok(surfaces >= 15, `found only ${surfaces} surfaces; is SOURCE right?`)
  assert.deepEqual(bare, [])
})

// Everything `@hozo/core` publishes is on the census screen, or excused.
//
// `examples/native-demo/Gallery.tsx` exists so a device can be asked about
// every primitive rather than the eight that happened to be arranged into
// an acceptance screen. That is only true while it stays complete, and a
// hand-written screen does not stay complete on its own -- which is the
// failure this repository keeps finding, in `WEB_ONLY`, in the fallback
// list, in the two `Dialog` copies.
//
// So the screen is hand-written and this is what keeps it honest. A
// component added to `@hozo/core` later has to be rendered there or
// written down here with the reason, and nothing gets to be neither.
//
// It also renders the screen, because a census nothing has ever run is a
// list rather than a census.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react') as {
  createElement: (type: unknown, props?: unknown, ...children: unknown[]) => unknown
}
const renderer = require('react-test-renderer') as {
  create: (element: unknown) => { toJSON: () => unknown }
  act: (callback: () => void) => void
}
const core = require('../../core/src/index.native.ts') as Record<string, unknown>

const here = path.dirname(fileURLToPath(import.meta.url))
const gallerySource = readFileSync(
  path.join(here, '..', '..', '..', 'examples', 'native-demo', 'Gallery.tsx'),
  'utf8',
)

/**
 * Components the census screen does not render, with the reason.
 *
 * Kept as a list so adding to it is a decision someone writes down.
 */
const NOT_ON_THE_SCREEN = new Map([
  ['CodeLines', 'Data-driven code lines covered by their dedicated Native host tests.'],
  [
    'WindowedTable',
    'Requires data, columns and a bounded viewport; covered by windowed-table host tests, with a release-emulator probe tracked by #2130, outside the primitive census.',
  ],
  [
    'CodeBlock',
    'Data-driven code figure covered by dedicated Native host tests and docs showcase.',
  ],
  ['CodeClipboardProvider', 'Clipboard context provider, not a census host.'],
  [
    'ErrorBoundary',
    'Draws nothing of its own until a child throws, and a census screen that throws on purpose is not a census; its fallback is covered by error-boundary-native.test.ts and its own tests in @hozo/primitives.',
  ],
  [
    'Splitter',
    'A size-driven adjustable handle with no testID; covered by the splitter host tests and docs showcase.',
  ],
  [
    'ResizablePane',
    'A named resize layout covered by the splitter host tests and docs showcase, outside the primitive census.',
  ],
  [
    'Combobox',
    'An ARIA pattern driven by `options` rather than children, with its own ' +
      'tests in `@hozo/core`. It also takes no `testID`, so a device could not ' +
      'find it on the screen even if it were there -- which is a finding of ' +
      'its own rather than a reason to widen this change.',
  ],
  ['Listbox', 'As `Combobox`.'],
  ['Menu', 'As `Combobox`, driven by `items`.'],
  [
    'Popover',
    'Its panel opens on a press, and the census screen never opens anything. The trigger and ' +
      'its text are covered by native-text-slots and presence.test.ts.',
  ],
  ['RadioGroup', 'As `Combobox`.'],
  ['Tabs', 'As `Combobox`, driven by `tabs`.'],
  ['Toolbar', 'As `Combobox`, driven by `items`.'],
  ['Tree', 'As `Combobox`, driven by `nodes`.'],
  ['HozoAvatar', 'The same component under its other published name.'],
  ['HozoPagination', 'The same component under its other published name.'],
  ['HozoStepper', 'The same component under its other published name.'],
  ['HozoOtpInput', 'The same component under its other published name.'],
  ['HozoCommandPalette', 'The same component under its other published name.'],
  ['HozoColorPicker', 'The same component under its other published name.'],
  ['HozoTable', 'The same component as Table, under the name compiled output imports.'],
  [
    'HozoTableCaption',
    'The same component as TableCaption, under the name compiled output imports.',
  ],
  [
    'HozoTableCell',
    'The same component as TableCell and TableHead, under the name compiled output imports.',
  ],
  ['HozoTableRow', 'The same component as TableRow, under the name compiled output imports.'],
  ['HozoTableSection', 'The component TableHeader, TableBody and TableFooter lower to.'],
  ['HozoChip', 'The same component under its other published name.'],
  ['HozoCombobox', 'The same component under its other published name.'],
  ['HozoListbox', 'The same component under its other published name.'],
  ['HozoMenu', 'The same component under its other published name.'],
  ['HozoPopover', 'The same component under its other published name.'],
  ['HozoRadioGroup', 'The same component under its other published name.'],
  ['HozoTabs', 'The same component under its other published name.'],
  ['HozoToolbar', 'The same component under its other published name.'],
  ['HozoTree', 'The same component under its other published name.'],
  [
    'FlatList',
    'A virtualised list that renders from `data` and `renderItem`. It was ' +
      'invisible to this census until #498: `forwardRef` made it an object ' +
      'rather than a function, and the collector only looks at functions. ' +
      'Rendering one here is a change to the screen rather than to this list.',
  ],
  ['HozoFlatList', 'The same component under its other published name.'],
  [
    'LineBreak',
    'A newline in its parent’s text, with no element of its own for the tree to name ' +
      '(decision 016). Covered by the typography test.',
  ],
  [
    'Skeleton',
    'Hidden from assistive technology by design, so the census -- which reads the ' +
      'accessibility tree -- would only ever report it absent. Covered by the backends’ tests.',
  ],
  [
    'HozoI18nProvider',
    'Renders nothing of its own: it puts a project’s i18n in context for the ' +
      'components below it (decision 008). Covered by the i18n tests in `@hozo/behaviors`.',
  ],
  [
    'Presence',
    'Renders nothing of its own: it keeps its child mounted while the child animates ' +
      'out, and the census screen never closes anything. Covered by `presence.test.ts`.',
  ],
  [
    'Dialog',
    'On the acceptance screen instead, where the round trip that opens and ' +
      'dismisses it lives. A modal on a census screen would cover the census.',
  ],
])

/** Every `testID` the screen assigns, which is how the tree is joined to it. */
const rendered = new Set(
  [...gallerySource.matchAll(/testID="gallery-(\w+)"/g)].map((match) => match[1] as string),
)

test('the screen renders something for every component core publishes', () => {
  const missing = Object.entries(core)
    .filter(([name, value]) => /^[A-Z]/.test(name) && typeof value === 'function')
    .map(([name]) => name)
    .filter((name) => !rendered.has(name) && !NOT_ON_THE_SCREEN.has(name))
    .sort()
  assert.deepEqual(
    missing,
    [],
    `not on Gallery.tsx and not excused: ${missing.join(', ')}. Render it there, or add it to NOT_ON_THE_SCREEN with the reason.`,
  )
})

test('nothing is excused that the screen actually renders', () => {
  // A stale exception reads as a rule. If one of these is added to the
  // screen later, the note above it stops being true.
  const contradictory = [...NOT_ON_THE_SCREEN.keys()].filter((name) => rendered.has(name)).sort()
  assert.deepEqual(contradictory, [])
})

test('the census is a census rather than a list', () => {
  // Guards the two above. Both pass trivially if the regular expression
  // stops matching -- a rename of the `testID` convention, say -- and a
  // guard that silently matches nothing is the failure this file exists
  // to prevent one level up.
  assert.ok(rendered.size >= 35, `only ${rendered.size} testIDs found in Gallery.tsx`)
})

test('and it renders', () => {
  // A screen nothing has run is a list of imports. This is the cheapest
  // thing that says the tree assembles: the same stub the rest of this
  // package renders against, so it does not prove React Native accepts it
  // -- the device job does that -- only that nothing throws on the way.
  const Gallery = require('../../../examples/native-demo/Gallery.tsx') as {
    default: unknown
  }
  // `toJSON` after the callback, not inside it: within `act` the commit
  // has not happened and the answer is still null, which reads exactly
  // like a component that rendered nothing. `native-render.ts` documents
  // the same trap and I walked into it anyway.
  let root: { toJSON: () => unknown } | undefined
  renderer.act(() => {
    root = renderer.create(react.createElement(Gallery.default))
  })
  const tree = (root as { toJSON: () => unknown }).toJSON()
  assert.ok(tree, 'the gallery rendered nothing')

  // Walked rather than stringified. `JSON.stringify` on a rendered tree
  // throws the moment any prop holds a React element -- a
  // `ListHeaderComponent` is one -- because an element carries a fiber
  // that points back at the tree. The error then names a circular
  // structure rather than the screen, which is a poor way to find out
  // that somebody added a list.
  const ids = new Set<string>()
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return
    const element = node as { props?: { testID?: unknown }; children?: unknown[] }
    if (typeof element.props?.testID === 'string') ids.add(element.props.testID)
    for (const child of element.children ?? []) walk(child)
  }
  walk(tree)

  for (const name of [
    'gallery-Breadcrumb',
    'gallery-Heading',
    'gallery-Ruby',
    'gallery-Summary',
    'gallery-Progress',
    'gallery-TextInput',
  ]) {
    assert.ok(ids.has(name), `${name} is not in the rendered tree`)
  }
})

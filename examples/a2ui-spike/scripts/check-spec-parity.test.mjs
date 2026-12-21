// Contract test proving the A2UI semantic catalog stays a strict, drift-free
// subset of `@hozo/ui/spec.json` (#2572).
//
// Reads `@hozo/ui/spec.json` through its public package export and compares it
// against the JSON Schema exported from `hozoUiSchemaCatalog`:
// - Every A2UI catalog component maps to real `@hozo/ui` / `@hozo/core` specs.
// - Every shared bounded enum (`Button.tone`, `Button.size`, `Alert.tone`,
//   `Alert.live`, `Stack.direction`, `Stack.gap`, `Stack.align`) matches the
//   component's canonical `values` in `spec.json`.
// - Every semantic colour token referenced by the A2UI `Text` presenter exists
//   in `@hozo/ui/theme.css` (`spec.tokens.colors`) with light + dark values.
// - No A2UI component exposes `className`, `style`, or any `*ClassName` styling
//   slot declared anywhere in `@hozo/ui/spec.json`, and every schema enforces
//   `additionalProperties: false`.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { exportCatalogJsonSchema, hozoUiSchemaCatalog } from '@hozo/a2ui/schemas'

const require = createRequire(import.meta.url)
const specPath = require.resolve('@hozo/ui/spec.json')
const uiSpec = JSON.parse(readFileSync(specPath, 'utf8'))

const specComponents = new Map(uiSpec.components.map((component) => [component.name, component]))
const catalogJson = exportCatalogJsonSchema(hozoUiSchemaCatalog)

/** Explicit mapping from each A2UI catalog entry to its backing Hozo spec components. */
const BACKING_COMPONENTS = {
  Stack: ['Stack'],
  Card: ['Card'],
  Text: ['Text', 'Markdown'],
  Alert: ['Alert'],
  Badge: ['Badge'],
  // Separator is a `@hozo/core` semantic primitive (outside the 5 core layout entries in spec.json).
  Separator: [],
  Tabs: ['Tabs'],
  Accordion: ['Accordion'],
  Modal: ['Dialog', 'Button'],
  Button: ['Button'],
  TextField: ['Field', 'Input'],
  TextArea: ['Field', 'TextArea'],
  Select: ['Field', 'NativeSelect'],
  MultiSelect: ['Listbox'],
  NumberInput: ['NumberInput'],
  Progress: ['Progress'],
  Spinner: ['Spinner'],
  Table: [
    'Table',
    'TableCaption',
    'TableHeader',
    'TableBody',
    'TableRow',
    'TableHead',
    'TableCell',
  ],
  Slider: ['Slider'],
  DateTimeInput: ['DatePicker', 'TimePicker', 'DateTimePicker'],
  CheckBox: ['Checkbox'],
  Switch: ['Switch'],
  RadioGroup: ['RadioGroup'],
}

/** Shared bounded enum props whose A2UI values must match `@hozo/ui/spec.json`. */
const ENUM_PARITY = [
  { a2ui: 'Stack', ui: 'Stack', prop: 'direction' },
  { a2ui: 'Stack', ui: 'Stack', prop: 'gap' },
  { a2ui: 'Stack', ui: 'Stack', prop: 'align' },
  { a2ui: 'Alert', ui: 'Alert', prop: 'tone' },
  {
    a2ui: 'Alert',
    ui: 'Alert',
    prop: 'live',
    // A2UI JSON uses string `'off'` instead of mixed boolean `false`.
    mapA2uiToSpec: (value) => (value === 'off' ? false : value),
  },
  { a2ui: 'Badge', ui: 'Badge', prop: 'tone' },
  { a2ui: 'Tabs', ui: 'Tabs', prop: 'orientation' },
  { a2ui: 'Slider', ui: 'Slider', prop: 'orientation' },
  { a2ui: 'Button', ui: 'Button', prop: 'tone' },
  { a2ui: 'Button', ui: 'Button', prop: 'size' },
]

/** Semantic colour tokens wired by `A2uiText` in `src/hozo-catalog.tsx`. */
const A2UI_TEXT_TOKENS = [
  'hozo-text-body',
  'hozo-text-subtle',
  'hozo-accent-text',
  'hozo-danger-text',
]

const sortValues = (values) =>
  [...values].sort((a, b) => String(a).localeCompare(String(b), 'en', { numeric: true }))

test('every A2UI catalog component is backed by real components in @hozo/ui/spec.json', () => {
  assert.equal(uiSpec.schemaVersion, 1)
  assert.equal(uiSpec.package, '@hozo/ui')

  const catalogNames = [...hozoUiSchemaCatalog.components.keys()].sort()
  assert.deepEqual(
    catalogNames,
    Object.keys(BACKING_COMPONENTS).sort(),
    'update BACKING_COMPONENTS when adding or removing an A2UI catalog component',
  )

  for (const [a2uiName, uiNames] of Object.entries(BACKING_COMPONENTS)) {
    for (const uiName of uiNames) {
      assert.ok(
        specComponents.has(uiName),
        `A2UI component ${a2uiName} references missing Hozo component ${uiName} in spec.json`,
      )
    }
  }

  const cardFlat = specComponents.get('Card')?.props.find((p) => p.name === 'flat')
  assert.equal(cardFlat?.type, 'boolean')
  assert.equal(catalogJson.components.Card.properties?.flat?.type, 'boolean')
})

test('A2UI bounded enum props stay in lockstep with @hozo/ui/spec.json', () => {
  for (const { a2ui, ui, prop, mapA2uiToSpec } of ENUM_PARITY) {
    const specProp = specComponents.get(ui)?.props.find((p) => p.name === prop)
    assert.ok(specProp?.values, `expected bounded values for ${ui}.${prop} in @hozo/ui/spec.json`)

    const a2uiProp = catalogJson.components[a2ui]?.properties?.[prop]
    assert.ok(Array.isArray(a2uiProp?.enum), `expected JSON Schema enum for A2UI ${a2ui}.${prop}`)

    const mappedA2ui = a2uiProp.enum.map((value) => (mapA2uiToSpec ? mapA2uiToSpec(value) : value))
    assert.deepEqual(
      sortValues(mappedA2ui),
      sortValues(specProp.values),
      `enum drift between A2UI ${a2ui}.${prop} and @hozo/ui ${ui}.${prop}`,
    )
  }
})

test('A2UI semantic text tokens exist in @hozo/ui/spec.json with light and dark values', () => {
  const colorsByName = new Map(uiSpec.tokens.colors.map((token) => [token.name, token]))
  for (const tokenName of A2UI_TEXT_TOKENS) {
    const token = colorsByName.get(tokenName)
    assert.ok(token, `missing semantic token ${tokenName} in @hozo/ui/spec.json`)
    assert.ok(token.light?.hex && token.dark?.hex, `expected light + dark hex on ${tokenName}`)
  }
})

test('A2UI schemas are strict and expose zero styling slots from @hozo/ui/spec.json', () => {
  const forbiddenSlots = new Set(['className', 'style'])
  for (const component of uiSpec.components) {
    for (const slot of component.slots ?? []) forbiddenSlots.add(slot.name)
  }
  assert.ok(forbiddenSlots.size >= 10, 'expected spec.json to surface component styling slots')

  for (const [name, schema] of Object.entries(catalogJson.components)) {
    assert.equal(
      schema.additionalProperties,
      false,
      `A2UI component ${name} must remain strict (additionalProperties: false)`,
    )
    for (const propName of Object.keys(schema.properties ?? {})) {
      assert.equal(
        forbiddenSlots.has(propName),
        false,
        `A2UI component ${name} exposes forbidden styling escape hatch ${propName}`,
      )
    }
  }

  // Runtime check: strict Zod schemas reject className and style payloads.
  assert.equal(
    hozoUiSchemaCatalog.components
      .get('Button')
      .schema.safeParse({ label: 'Save', className: 'bg-red-500' }).success,
    false,
  )
  assert.equal(
    hozoUiSchemaCatalog.components
      .get('Card')
      .schema.safeParse({ children: ['a'], style: { padding: 12 } }).success,
    false,
  )
})

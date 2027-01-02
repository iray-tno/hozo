// Contract test proving `@hozo/a2ui` stays strictly aligned with `@hozo/ui/spec.json`:
// - `src/spec-enums.ts` matches `scripts/a2ui-spec-enums.mjs` output byte-for-byte.
// - Every A2UI catalog component maps to real `@hozo/ui` / `@hozo/core` components.
// - Every shared bounded enum matches `@hozo/ui/spec.json`.
// - Every semantic colour token referenced by `A2uiText` exists in `@hozo/ui/spec.json`.
// - Zero styling slots (`className`, `style`, `*ClassName`) leak into the A2UI catalog.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import {
  renderSpecEnums,
  SPEC_ENUM_BINDINGS,
  TARGET_PATH,
} from '../../../scripts/a2ui-spec-enums.mjs'
import { exportCatalogJsonSchema, hozoUiSchemaCatalog } from '../dist/schemas.js'

interface UiSpecProp {
  name: string
  type: string
  values?: Array<string | number | boolean>
}

interface UiSpecComponent {
  name: string
  props: UiSpecProp[]
  slots?: Array<{ name: string }>
}

interface UiSpec {
  schemaVersion: number
  package: string
  components: UiSpecComponent[]
  tokens: {
    colors: Array<{ name: string; light?: { hex?: string }; dark?: { hex?: string } }>
  }
}

const require = createRequire(import.meta.url)
const specPath = require.resolve('@hozo/ui/spec.json')
const uiSpec = JSON.parse(readFileSync(specPath, 'utf8')) as UiSpec

const specComponents = new Map(uiSpec.components.map((component) => [component.name, component]))
const catalogJson = exportCatalogJsonSchema(hozoUiSchemaCatalog) as {
  components: Record<
    string,
    {
      additionalProperties?: boolean
      properties?: Record<string, { type?: string; enum?: string[] }>
    }
  >
}

const BACKING_COMPONENTS: Record<string, readonly string[]> = {
  // 18 standard A2UI Basic Catalog components
  Text: ['Text', 'Markdown'],
  // Layout & media primitives backed by `@hozo/core` / `@hozo/svg` / `@hozo/media`.
  Row: [],
  Column: [],
  List: [],
  Card: ['Card'],
  Tabs: ['Tabs'],
  Divider: [],
  Icon: [],
  Image: [],
  Video: ['Button'],
  AudioPlayer: ['Button'],
  Button: ['Button'],
  Modal: ['Dialog', 'Button'],
  TextField: ['Field', 'Input', 'TextArea'],
  CheckBox: ['Checkbox'],
  ChoicePicker: ['Input', 'Chip', 'Checkbox', 'RadioGroup'],
  Slider: ['Slider'],
  DateTimeInput: ['DatePicker', 'TimePicker', 'DateTimePicker'],
  // Non-overlapping Hozo extensions (#3321)
  Alert: ['Alert'],
  Badge: ['Badge'],
  Accordion: ['Accordion'],
  Select: ['Field', 'NativeSelect'],
  Switch: ['Switch'],
  Progress: ['Progress'],
  Spinner: ['Spinner'],
  DateRangePicker: ['DateRangePicker'],
  NumberInput: ['NumberInput'],
  Table: [
    'Table',
    'TableCaption',
    'TableHeader',
    'TableBody',
    'TableRow',
    'TableHead',
    'TableCell',
  ],
}

const A2UI_TEXT_TOKENS = [
  'hozo-text-body',
  'hozo-text-subtle',
  'hozo-accent-text',
  'hozo-danger-text',
]

test('src/spec-enums.ts is freshly generated from @hozo/ui/spec.json', () => {
  const current = readFileSync(TARGET_PATH, 'utf8').replaceAll('\r\n', '\n')
  const expected = renderSpecEnums(uiSpec)
  assert.equal(
    current,
    expected,
    'packages/a2ui/src/spec-enums.ts drifted from packages/ui/spec.json; run: node scripts/a2ui-spec-enums.mjs',
  )
})

test('every A2UI catalog component maps to real specs in @hozo/ui/spec.json', () => {
  assert.equal(uiSpec.schemaVersion, 1)
  assert.equal(uiSpec.package, '@hozo/ui')

  assert.deepEqual(
    [...hozoUiSchemaCatalog.components.keys()].sort(),
    Object.keys(BACKING_COMPONENTS).sort(),
    'update BACKING_COMPONENTS when adding or removing an A2UI catalog component',
  )

  for (const [a2uiName, uiNames] of Object.entries(BACKING_COMPONENTS)) {
    for (const uiName of uiNames) {
      assert.ok(
        specComponents.has(uiName),
        `A2UI ${a2uiName} references missing Hozo component ${uiName}`,
      )
    }
  }
})

test('every shared A2UI bounded enum matches @hozo/ui/spec.json in canonical order', () => {
  for (const binding of SPEC_ENUM_BINDINGS) {
    const specProp = specComponents
      .get(binding.ui)
      ?.props.find((entry) => entry.name === binding.prop)
    assert.ok(specProp?.values, `expected bounded values for ${binding.ui}.${binding.prop}`)

    const expected = specProp.values
      .map((value) => (binding.mapSpecToA2ui ? binding.mapSpecToA2ui(value) : String(value)))
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))

    const actual = catalogJson.components[binding.a2ui]?.properties?.[binding.prop]?.enum
    assert.deepEqual(
      actual,
      expected,
      `enum drift between A2UI ${binding.a2ui}.${binding.prop} and @hozo/ui ${binding.ui}.${binding.prop}`,
    )
  }
})

test('A2UI semantic text tokens exist in @hozo/ui/spec.json and zero styling slots leak', () => {
  const colors = new Map(uiSpec.tokens.colors.map((token) => [token.name, token]))
  for (const tokenName of A2UI_TEXT_TOKENS) {
    const token = colors.get(tokenName)
    assert.ok(token?.light?.hex && token?.dark?.hex, `missing light/dark hex for ${tokenName}`)
  }

  const forbidden = new Set(['className', 'style'])
  for (const component of uiSpec.components) {
    for (const slot of component.slots ?? []) forbidden.add(slot.name)
  }
  assert.ok(forbidden.size >= 10)

  for (const [name, schema] of Object.entries(catalogJson.components)) {
    assert.equal(schema.additionalProperties, false, `${name} must remain strict`)
    for (const propName of Object.keys(schema.properties ?? {})) {
      assert.equal(forbidden.has(propName), false, `${name} exposes styling slot ${propName}`)
    }
  }
})

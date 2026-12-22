// Generates `packages/a2ui/src/spec-enums.ts` from `packages/ui/spec.json`
// so every shared bounded enum in `@hozo/a2ui` derives from one canonical IR
// with zero runtime JSON weight in Web or React Native bundles (#2251).
//
//   node scripts/a2ui-spec-enums.mjs          # write
//   node scripts/a2ui-spec-enums.mjs --check  # verify, exit 1 on drift

import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const UI_SPEC_PATH = path.join(root, 'packages', 'ui', 'spec.json')
export const TARGET_PATH = path.join(root, 'packages', 'a2ui', 'src', 'spec-enums.ts')

/** Canonical mapping from A2UI catalog component/prop to `@hozo/ui/spec.json`. */
export const SPEC_ENUM_BINDINGS = [
  { a2ui: 'Stack', ui: 'Stack', prop: 'direction' },
  { a2ui: 'Stack', ui: 'Stack', prop: 'gap' },
  { a2ui: 'Stack', ui: 'Stack', prop: 'align' },
  { a2ui: 'Alert', ui: 'Alert', prop: 'tone' },
  {
    a2ui: 'Alert',
    ui: 'Alert',
    prop: 'live',
    // A2UI JSON uses string `'off'` instead of mixed boolean `false`.
    mapSpecToA2ui: (value) => (value === false ? 'off' : String(value)),
  },
  { a2ui: 'Badge', ui: 'Badge', prop: 'tone' },
  { a2ui: 'Tabs', ui: 'Tabs', prop: 'orientation' },
  { a2ui: 'Slider', ui: 'Slider', prop: 'orientation' },
  { a2ui: 'Button', ui: 'Button', prop: 'tone' },
  { a2ui: 'Button', ui: 'Button', prop: 'size' },
  { a2ui: 'Spinner', ui: 'Spinner', prop: 'size' },
]

export function renderSpecEnums(uiSpec) {
  const byName = new Map(uiSpec.components.map((component) => [component.name, component]))
  const grouped = new Map()

  for (const { a2ui, ui, prop, mapSpecToA2ui } of SPEC_ENUM_BINDINGS) {
    const specComponent = byName.get(ui)
    if (!specComponent) {
      throw new Error(`Missing component "${ui}" in @hozo/ui/spec.json`)
    }
    const specProp = specComponent.props.find((entry) => entry.name === prop)
    if (!Array.isArray(specProp?.values) || specProp.values.length === 0) {
      throw new Error(`Missing bounded enum values for ${ui}.${prop} in @hozo/ui/spec.json`)
    }
    const values = specProp.values
      .map((value) => (mapSpecToA2ui ? mapSpecToA2ui(value) : String(value)))
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    if (!grouped.has(a2ui)) grouped.set(a2ui, [])
    grouped.get(a2ui).push({ prop, values })
  }

  const lines = [
    '// Generated from packages/ui/spec.json by scripts/a2ui-spec-enums.mjs.',
    '// Do not edit by hand; run `node scripts/a2ui-spec-enums.mjs` to update.',
    '',
    'export const HOZO_UI_SPEC_ENUMS = {',
  ]
  for (const [component, entries] of grouped) {
    lines.push(`  ${component}: {`)
    for (const { prop, values } of entries) {
      const tuple = values.map((value) => `'${value}'`).join(', ')
      lines.push(`    ${prop}: [${tuple}],`)
    }
    lines.push('  },')
  }
  lines.push('} as const', '')
  return lines.join('\n')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const uiSpec = JSON.parse(readFileSync(UI_SPEC_PATH, 'utf8'))
  const expected = renderSpecEnums(uiSpec)
  if (process.argv.includes('--check')) {
    const current = readFileSync(TARGET_PATH, 'utf8').replaceAll('\r\n', '\n')
    if (current !== expected) {
      console.error(
        'packages/a2ui/src/spec-enums.ts is out of date. Run: node scripts/a2ui-spec-enums.mjs',
      )
      process.exit(1)
    }
    console.log('packages/a2ui/src/spec-enums.ts is current')
  } else {
    writeFileSync(TARGET_PATH, expected)
    console.log('wrote packages/a2ui/src/spec-enums.ts')
  }
}

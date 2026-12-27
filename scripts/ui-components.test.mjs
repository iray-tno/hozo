import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { OUTPUTS, renderAllOutputs, SPEC_SCHEMA_VERSION } from './ui-components.mjs'

const renderedPromise = renderAllOutputs()

test('generated UI spec artifacts (spec.json, COMPONENTS.md, docs/components.md, landing reference) are current', async () => {
  const { files } = await renderedPromise
  for (const [file, expected] of Object.entries(files)) {
    const shipped = readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
    assert.equal(
      shipped,
      expected,
      `${path.basename(file)} is out of date; run pnpm build, then pnpm docs:components`,
    )
  }
})

test('spec.json captures @hozo/ui, @hozo/ui/markdown, @hozo/core, slots, bounded enum values, and theme tokens', async () => {
  const { spec } = await renderedPromise
  assert.equal(spec.schemaVersion, SPEC_SCHEMA_VERSION)
  assert.equal(spec.package, '@hozo/ui')

  const byName = new Map(spec.components.map((c) => [c.name, c]))

  // Button: bounded tone/size unions + defaults + className slot
  const button = byName.get('Button')
  assert.ok(button, 'expected Button in spec.json')
  assert.equal(button.importPath, '@hozo/ui')
  const tone = button.props.find((p) => p.name === 'tone')
  assert.deepEqual(tone?.values, ['accent', 'danger', 'neutral', 'quiet'])
  assert.equal(tone?.default, "'neutral'")
  const size = button.props.find((p) => p.name === 'size')
  assert.deepEqual(size?.values, ['md', 'sm'])
  assert.equal(size?.default, "'md'")
  assert.ok(
    button.slots.some((s) => s.name === 'className'),
    'expected className slot on Button',
  )

  // Markdown: subpath export `@hozo/ui/markdown` is included
  const markdown = byName.get('Markdown')
  assert.ok(markdown, 'expected Markdown from @hozo/ui/markdown in spec.json')
  assert.equal(markdown.importPath, '@hozo/ui/markdown')
  assert.ok(markdown.props.some((p) => p.name === 'children' && !p.optional))

  // One with a signature for each shape is listed with all of them
  for (const name of ['Combobox', 'Listbox']) {
    const multiple = byName.get(name)?.props.find((p) => p.name === 'multiple')
    assert.equal(multiple?.optional, true, `expected ${name} to do without multiple`)
  }

  // Extra *ClassName slots are captured cleanly
  const commandPalette = byName.get('CommandPalette')
  assert.ok(commandPalette)
  assert.ok(
    commandPalette.slots.some((s) => s.name === 'panelClassName'),
    'expected panelClassName slot on CommandPalette',
  )

  // Accessibility requirements are surfaced
  const colorPicker = byName.get('ColorPicker')
  assert.ok(colorPicker)
  assert.equal(colorPicker.a11y.requiresLabel, true)

  // Core layout and semantic landmark primitives are present
  for (const core of [
    'View',
    'Text',
    'Pressable',
    'Image',
    'ScrollView',
    'Main',
    'Header',
    'Footer',
    'Nav',
    'Section',
    'Article',
    'Aside',
    'Heading',
    'Link',
    'List',
    'ListItem',
  ]) {
    assert.equal(byName.get(core)?.importPath, '@hozo/core')
  }
  assert.ok(
    byName.get('Heading')?.props.some((p) => p.name === 'level'),
    'expected Heading to expose level prop',
  )

  // Semantic tokens from @hozo/ui/theme.css carry light + dark hex/css values
  assert.ok(
    spec.tokens.colors.length >= 25,
    `expected >= 25 color tokens, got ${spec.tokens.colors.length}`,
  )
  const accent = spec.tokens.colors.find((t) => t.name === 'hozo-accent')
  assert.ok(
    accent?.light.hex && accent?.light.css && accent?.dark?.hex && accent?.dark?.css,
    'expected light + dark hex and css values on hozo-accent',
  )
  assert.ok(spec.tokens.radii.some((r) => r.name === 'hozo-control' && r.px > 0))
  assert.ok(spec.tokens.shadows.some((s) => s.name === 'hozo-surface'))

  // Union overloads collapse `boolean | true` cleanly
  const accordion = byName.get('Accordion')
  assert.equal(accordion?.props.find((p) => p.name === 'multiple')?.type, 'boolean')

  // Shipped spec.json parses cleanly
  const parsed = JSON.parse(readFileSync(OUTPUTS.specJson, 'utf8'))
  assert.equal(parsed.components.length, spec.components.length)
})

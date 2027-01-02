import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { run } from './index.mjs'
import { runSpec } from './spec.mjs'

const cli = fileURLToPath(new URL('./cli.mjs', import.meta.url))
const ui = fileURLToPath(new URL('../../ui/', import.meta.url))
const a2ui = fileURLToPath(new URL('../../a2ui/', import.meta.url))
const uiVersion = JSON.parse(readFileSync(path.join(ui, 'package.json'), 'utf8')).version
const a2uiVersion = JSON.parse(readFileSync(path.join(a2ui, 'package.json'), 'utf8')).version

const capture = () => ({
  output: '',
  write(value) {
    this.output += value
  },
})

function projectWithUi(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'hozo-spec-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(path.join(root, 'node_modules', '@hozo'), { recursive: true })
  symlinkSync(ui, path.join(root, 'node_modules', '@hozo', 'ui'), 'junction')
  writeFileSync(
    path.join(root, 'package.json'),
    JSON.stringify({ name: 'spec-app', dependencies: { '@hozo/ui': uiVersion } }),
  )
  return root
}

function projectWithA2ui(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'hozo-spec-a2ui-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(path.join(root, 'node_modules', '@hozo'), { recursive: true })
  symlinkSync(a2ui, path.join(root, 'node_modules', '@hozo', 'a2ui'), 'junction')
  writeFileSync(
    path.join(root, 'package.json'),
    JSON.stringify({ name: 'a2ui-app', dependencies: { '@hozo/a2ui': a2uiVersion } }),
  )
  return root
}

function emptyProject(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'hozo-spec-empty-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'no-ui-app' }))
  return root
}

const invoke = async (cwd, ...argv) => {
  const stdout = capture()
  const stderr = capture()
  const result = await runSpec(argv, { stdout, stderr }, cwd)
  return { ...result, stdout: stdout.output, stderr: stderr.output }
}

test('hozo spec lists all @hozo/ui and @hozo/core components in text, json, and md', async (t) => {
  const root = projectWithUi(t)

  const text = await invoke(root)
  assert.equal(text.exit, 0)
  assert.match(text.stdout, new RegExp(`^@hozo/ui@${uiVersion.replaceAll('.', '\\.')}`))
  assert.match(text.stdout, /Button/)
  assert.match(text.stdout, /Markdown\s+\[@hozo\/ui\/markdown\]/)
  assert.match(text.stdout, /@hozo\/core:/)

  const json = await invoke(root, '--format', 'json')
  assert.equal(json.exit, 0)
  const parsed = JSON.parse(json.stdout)
  assert.equal(parsed.schemaVersion, 1)
  assert.equal(parsed.version, uiVersion)
  assert.ok(parsed.counts.ui >= 45)
  assert.equal(parsed.counts.core, 16)
  assert.ok(parsed.components.some((c) => c.name === 'Main' && c.importPath === '@hozo/core'))
  assert.ok(
    parsed.components.some((c) => c.name === 'Markdown' && c.importPath === '@hozo/ui/markdown'),
  )

  const md = await invoke(root, '--format', 'md')
  assert.equal(md.exit, 0)
  assert.match(md.stdout, /^# @hozo\/ui@/m)
  assert.match(md.stdout, /\| `Button` \| `@hozo\/ui` \|/)
})

test('hozo spec <Component> supports case-insensitive, kebab-case, and Hozo-prefixed lookups', async (t) => {
  const root = projectWithUi(t)

  for (const query of ['Button', 'button', 'HozoButton']) {
    const res = await invoke(root, query, '--format', 'json')
    assert.equal(res.exit, 0, query)
    const parsed = JSON.parse(res.stdout)
    assert.equal(parsed.component.name, 'Button')
    assert.deepEqual(parsed.component.props.find((p) => p.name === 'tone')?.values, [
      'accent',
      'danger',
      'neutral',
      'quiet',
    ])
    assert.equal(parsed.component.props.find((p) => p.name === 'tone')?.default, "'neutral'")
  }

  for (const query of ['date-picker', 'DatePicker', 'hozo-date-picker']) {
    const res = await invoke(root, query, '--format', 'json')
    assert.equal(res.exit, 0, query)
    const parsed = JSON.parse(res.stdout)
    assert.equal(parsed.component.name, 'DatePicker')
    // Referenced supporting types are automatically attached for DatePicker
    const typeNames = parsed.types.map((entry) => entry.name)
    assert.ok(
      typeNames.includes('CalendarDate'),
      `expected CalendarDate in ${typeNames.join(', ')}`,
    )
    assert.ok(
      typeNames.includes('CalendarMonth'),
      `expected CalendarMonth in ${typeNames.join(', ')}`,
    )
    assert.ok(typeNames.includes('CalendarDay'), `expected CalendarDay in ${typeNames.join(', ')}`)
  }

  // Markdown subpath import and CommandPalette extra slots
  const markdownText = await invoke(root, 'markdown')
  assert.equal(markdownText.exit, 0)
  assert.match(markdownText.stdout, /import \{ Markdown \} from '@hozo\/ui\/markdown'/)

  const paletteMd = await invoke(root, 'command-palette', '--format', 'md')
  assert.equal(paletteMd.exit, 0)
  assert.match(paletteMd.stdout, /`panelClassName`/)
  assert.match(paletteMd.stdout, /`Command`/)
})

test('hozo spec tokens and types support filtering and all output formats', async (t) => {
  const root = projectWithUi(t)

  const allTokens = await invoke(root, 'tokens', '--format', 'json')
  assert.equal(allTokens.exit, 0)
  const parsedTokens = JSON.parse(allTokens.stdout)
  assert.equal(parsedTokens.stylesheet, '@hozo/ui/theme.css')
  assert.ok(parsedTokens.colors.length >= 25)
  assert.ok(parsedTokens.radii.length >= 4)
  assert.ok(parsedTokens.shadows.length >= 1)

  const accent = await invoke(root, 'tokens', 'accent', '--format', 'json')
  assert.equal(accent.exit, 0)
  const parsedAccent = JSON.parse(accent.stdout)
  assert.ok(parsedAccent.colors.length >= 4)
  assert.ok(parsedAccent.colors.every((c) => c.group === 'accent' || c.name.includes('accent')))

  const tokensMd = await invoke(root, 'tokens', 'radii', '--format', 'md')
  assert.equal(tokensMd.exit, 0)
  assert.match(tokensMd.stdout, /\| `hozo-control` \| radius \|/)

  const allTypes = await invoke(root, 'types', '--format', 'json')
  assert.equal(allTypes.exit, 0)
  assert.ok(JSON.parse(allTypes.stdout).types.length >= 20)

  const oneType = await invoke(root, 'types', 'calendar-date', '--format', 'text')
  assert.equal(oneType.exit, 0)
  assert.match(oneType.stdout, /^CalendarDate\n/)
  assert.match(oneType.stdout, /year\s+number/)
})

test('hozo spec reports clear exit 2 errors with spelling suggestions and missing-package checks', async (t) => {
  const root = projectWithUi(t)
  const empty = emptyProject(t)

  const typo = await invoke(root, 'Buton')
  assert.equal(typo.exit, 2)
  assert.equal(typo.error?.code, 'unknown-component')
  assert.match(typo.error?.message ?? '', /Did you mean Button/)

  const badFormat = await invoke(root, 'Button', '--format', 'yaml')
  assert.equal(badFormat.exit, 2)
  assert.equal(badFormat.error?.code, 'unknown-option')

  const badToken = await invoke(root, 'tokens', 'does-not-exist')
  assert.equal(badToken.exit, 2)
  assert.equal(badToken.error?.code, 'unknown-token')

  const badType = await invoke(root, 'types', 'CalendarDat')
  assert.equal(badType.exit, 2)
  assert.equal(badType.error?.code, 'unknown-type')
  assert.match(badType.error?.message ?? '', /CalendarDate/)

  const missing = await invoke(empty, 'Button')
  assert.equal(missing.exit, 2)
  assert.equal(missing.error?.code, 'missing-package')

  // Via top-level router with --project and --format json
  const streams = { stdout: capture(), stderr: capture() }
  const code = await run(['spec', 'Buton', '--project', root, '--format', 'json'], streams)
  assert.equal(code, 2)
  assert.match(streams.stderr.output, /\[unknown-component\]/)
  assert.equal(JSON.parse(streams.stdout.output).error.code, 'unknown-component')
})

test('hozo spec a2ui exports the JSON Schema 2020-12 catalog in text, json, and md', async (t) => {
  const root = projectWithA2ui(t)
  const empty = emptyProject(t)

  const json = await invoke(root, 'a2ui', '--format', 'json')
  assert.equal(json.exit, 0)
  const doc = JSON.parse(json.stdout)
  assert.equal(doc.$schema, 'https://json-schema.org/draft/2020-12/schema')
  assert.equal(doc.catalogId, 'urn:hozo:a2ui:ui:v2')
  assert.equal(doc.protocolVersion, '1.0')
  assert.deepEqual(Object.keys(doc.components).sort(), [
    'Accordion',
    'Alert',
    'AudioPlayer',
    'Badge',
    'Button',
    'Card',
    'CheckBox',
    'ChoicePicker',
    'Column',
    'DateRangePicker',
    'DateTimeInput',
    'Divider',
    'Icon',
    'Image',
    'List',
    'Modal',
    'NumberInput',
    'Progress',
    'Row',
    'Select',
    'Slider',
    'Spinner',
    'Switch',
    'Table',
    'Tabs',
    'Text',
    'TextField',
    'Video',
  ])
  assert.equal(doc.components.Button.additionalProperties, false)
  assert.equal(doc.components.Button.properties.className, undefined)
  assert.equal(doc.functions.formatString.returnType, 'string')

  const text = await invoke(root, 'a2ui')
  assert.equal(text.exit, 0)
  assert.match(text.stdout, /^@hozo\/a2ui@/)
  assert.match(text.stdout, /Switch/)
  assert.match(text.stdout, /formatString\s+\[string\]/)

  const md = await invoke(root, 'a2ui', '--format', 'md')
  assert.equal(md.exit, 0)
  assert.match(md.stdout, /^# @hozo\/a2ui@/m)
  assert.match(md.stdout, /\| `Tabs` \|/)
  assert.match(md.stdout, /\| `email` \| `boolean` \|/)

  const oneJson = await invoke(root, 'a2ui', 'text-field', '--format', 'json')
  assert.equal(oneJson.exit, 0)
  const parsedOne = JSON.parse(oneJson.stdout)
  assert.equal(parsedOne.component, 'TextField')
  assert.equal(parsedOne.schema.additionalProperties, false)
  assert.ok(parsedOne.$defs?.DynamicString, 'single-component JSON includes referenced $defs')
  assert.ok(parsedOne.$defs?.Checks)
  assert.equal(parsedOne.$defs?.Action, undefined, 'unreferenced $defs are omitted')

  const oneTextMd = await invoke(root, 'a2ui', 'text-field', '--format', 'md')
  assert.equal(oneTextMd.exit, 0)
  assert.match(oneTextMd.stdout, /\| `label` \| yes \| `string \\\| Binding \\\| Call` \|/)
  assert.match(oneTextMd.stdout, /\| `value` \| yes \| `string \\\| Binding \\\| Call` \|/)

  const choiceJson = await invoke(root, 'a2ui', 'choice-picker', '--format', 'json')
  assert.equal(choiceJson.exit, 0)
  assert.equal(JSON.parse(choiceJson.stdout).component, 'ChoicePicker')

  const dtJson = await invoke(root, 'a2ui', 'date-time-input', '--format', 'json')
  assert.equal(dtJson.exit, 0)
  assert.equal(JSON.parse(dtJson.stdout).component, 'DateTimeInput')

  const modalJson = await invoke(root, 'a2ui', 'modal', '--format', 'json')
  assert.equal(modalJson.exit, 0)
  assert.equal(JSON.parse(modalJson.stdout).component, 'Modal')

  const oneMd = await invoke(root, 'a2ui', 'Button', '--format', 'md')
  assert.equal(oneMd.exit, 0)
  assert.match(oneMd.stdout, /^## A2UI `Button`/m)

  const typo = await invoke(root, 'a2ui', 'Buton')
  assert.equal(typo.exit, 2)
  assert.equal(typo.error?.code, 'unknown-component')
  assert.match(typo.error?.message ?? '', /Did you mean Button/)

  const missing = await invoke(empty, 'a2ui', '--format', 'json')
  assert.equal(missing.exit, 2)
  assert.equal(missing.error?.code, 'missing-package')
})

test('hozo spec and hozo spec a2ui run offline without loading @hozo/compiler, @hozo/navigation, or react', (t) => {
  const uiRoot = projectWithUi(t)
  const a2uiRoot = projectWithA2ui(t)
  const hook = `data:text/javascript,${encodeURIComponent(
    "import { registerHooks } from 'node:module'; registerHooks({ resolve(s, c, next) { if (/audit\\/index|@hozo.(compiler|navigation)|^react$/.test(s)) process.stderr.write('loaded ' + s + '\\n'); return next(s, c) } })",
  )}`
  const uiResult = spawnSync(
    process.execPath,
    ['--import', hook, cli, 'spec', 'Button', '--project', uiRoot, '--format', 'json'],
    { encoding: 'utf8' },
  )
  assert.equal(uiResult.status, 0, uiResult.stderr)
  assert.equal(uiResult.stderr, '')
  assert.equal(JSON.parse(uiResult.stdout).component.name, 'Button')

  const a2uiResult = spawnSync(
    process.execPath,
    ['--import', hook, cli, 'spec', 'a2ui', '--project', a2uiRoot, '--format', 'json'],
    { encoding: 'utf8' },
  )
  assert.equal(a2uiResult.status, 0, a2uiResult.stderr)
  assert.equal(a2uiResult.stderr, '')
  assert.equal(JSON.parse(a2uiResult.stdout).catalogId, 'urn:hozo:a2ui:ui:v2')
})

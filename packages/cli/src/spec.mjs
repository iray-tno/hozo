// `hozo spec [Component|tokens|types]` (#2572): inspect `@hozo/ui` component
// props, styling slots, defaults, supporting types, and semantic theme tokens.
//
// Reads `@hozo/ui/spec.json` and nothing else, so it works offline and loads
// no compiler addon or TypeScript toolchain.

import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const help = `Usage: hozo spec [options]
       hozo spec <Component> [options]
       hozo spec tokens [group|name] [options]
       hozo spec types [TypeName] [options]
       hozo spec a2ui [Component] [options]

Inspects @hozo/ui components, @hozo/core layout primitives, styling slots,
supporting types, and @hozo/ui/theme.css semantic tokens from the installed
@hozo/ui/spec.json, or exports the @hozo/a2ui semantic catalog JSON Schema
2020-12 from the installed @hozo/a2ui/schemas. Offline: no compiler, no network.

Component names match exact PascalCase (Button, DatePicker), case-insensitive
(button), kebab-case (date-picker), or Hozo-prefixed (HozoButton).

Options:
  --format text|json|md  Output format (default: text)
  --project <dir>        Project directory to resolve packages from (default: cwd)
  --help                 Show this help`

const normalizeKey = (name) =>
  name
    .trim()
    .replace(/^hozo[-_]?/i, '')
    .replace(/[-_\s]/g, '')
    .toLowerCase()

function levenshtein(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1))
      previous = current
    }
  }
  return row[b.length]
}

function nearest(names, wanted) {
  const target = normalizeKey(wanted)
  return names
    .map((name) => {
      const key = normalizeKey(name)
      const score = key.includes(target) || target.includes(key) ? 0 : levenshtein(key, target)
      return [name, score]
    })
    .filter(([, score]) => score <= Math.max(3, Math.ceil(target.length / 2)))
    .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([name]) => name)
}

/**
 * Load `@hozo/ui/spec.json` and its package version from `project`.
 * Falls back to `<project>/packages/ui/spec.json` when run at the Hozo workspace root.
 */
export function loadUiSpec(project) {
  let pkgFile
  let specFile
  const req = createRequire(path.join(project, 'package.json'))
  try {
    pkgFile = req.resolve('@hozo/ui/package.json')
  } catch {
    pkgFile = undefined
  }

  if (pkgFile) {
    try {
      specFile = req.resolve('@hozo/ui/spec.json')
    } catch {
      const direct = path.join(path.dirname(pkgFile), 'spec.json')
      if (existsSync(direct)) specFile = direct
    }
    const version = JSON.parse(readFileSync(pkgFile, 'utf8')).version
    if (!specFile) {
      return {
        error: {
          message: `@hozo/ui@${version} does not ship spec.json; upgrade @hozo/ui to inspect specs`,
          code: 'missing-spec',
        },
      }
    }
    return {
      spec: JSON.parse(readFileSync(specFile, 'utf8')),
      version,
      specFile,
    }
  }

  // Hozo workspace root fallback (only when `packages/ui/package.json` is `@hozo/ui`).
  const workspacePkg = path.join(project, 'packages', 'ui', 'package.json')
  const workspaceSpec = path.join(project, 'packages', 'ui', 'spec.json')
  if (existsSync(workspacePkg) && existsSync(workspaceSpec)) {
    const manifest = JSON.parse(readFileSync(workspacePkg, 'utf8'))
    if (manifest.name === '@hozo/ui') {
      return {
        spec: JSON.parse(readFileSync(workspaceSpec, 'utf8')),
        version: manifest.version,
        specFile: workspaceSpec,
      }
    }
  }

  return {
    error: {
      message:
        '@hozo/ui is not installed in this project; install @hozo/ui or pass --project <dir>',
      code: 'missing-package',
    },
  }
}

/**
 * Load `@hozo/a2ui/schemas` and export its JSON Schema 2020-12 catalog offline.
 * Falls back to `<project>/packages/a2ui/dist/schemas.js` when run at the Hozo workspace root.
 */
export async function loadA2uiCatalog(project) {
  let pkgFile
  let schemasFile
  const req = createRequire(path.join(project, 'package.json'))
  try {
    pkgFile = req.resolve('@hozo/a2ui/package.json')
  } catch {
    pkgFile = undefined
  }

  if (pkgFile) {
    try {
      schemasFile = req.resolve('@hozo/a2ui/schemas')
    } catch {
      const direct = path.join(path.dirname(pkgFile), 'dist', 'schemas.js')
      if (existsSync(direct)) schemasFile = direct
    }
    const version = JSON.parse(readFileSync(pkgFile, 'utf8')).version
    if (!schemasFile) {
      return {
        error: {
          message: `@hozo/a2ui@${version} does not expose ./schemas; build or upgrade @hozo/a2ui`,
          code: 'missing-spec',
        },
      }
    }
    const mod = await import(pathToFileURL(schemasFile).href)
    return {
      doc: mod.exportCatalogJsonSchema(mod.hozoUiSchemaCatalog),
      version,
      schemasFile,
    }
  }

  const workspacePkg = path.join(project, 'packages', 'a2ui', 'package.json')
  const workspaceSchemas = path.join(project, 'packages', 'a2ui', 'dist', 'schemas.js')
  if (existsSync(workspacePkg) && existsSync(workspaceSchemas)) {
    const manifest = JSON.parse(readFileSync(workspacePkg, 'utf8'))
    if (manifest.name === '@hozo/a2ui') {
      const mod = await import(pathToFileURL(workspaceSchemas).href)
      return {
        doc: mod.exportCatalogJsonSchema(mod.hozoUiSchemaCatalog),
        version: manifest.version,
        schemasFile: workspaceSchemas,
      }
    }
  }

  return {
    error: {
      message:
        '@hozo/a2ui is not installed in this project; install @hozo/a2ui or pass --project <dir>',
      code: 'missing-package',
    },
  }
}

function collectReferencedDefs(root, allDefs) {
  if (!allDefs || typeof allDefs !== 'object') return undefined
  const found = new Set()
  const walk = (node) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const item of node) walk(item)
      return
    }
    if (typeof node.$ref === 'string' && node.$ref.startsWith('#/$defs/')) {
      const name = node.$ref.slice('#/$defs/'.length)
      if (!found.has(name) && name in allDefs) {
        found.add(name)
        walk(allDefs[name])
      }
    }
    for (const value of Object.values(node)) walk(value)
  }
  walk(root)
  if (found.size === 0) return undefined
  const picked = {}
  for (const [name, schema] of Object.entries(allDefs)) {
    if (found.has(name)) picked[name] = schema
  }
  return picked
}

function summarizeJsonSchemaProp(schema, defs, seen = new Set()) {
  if (!schema || typeof schema !== 'object') return 'unknown'
  if (typeof schema.$ref === 'string' && schema.$ref.startsWith('#/$defs/')) {
    const name = schema.$ref.slice('#/$defs/'.length)
    if (name === 'DataBinding') return 'Binding'
    if (name === 'FunctionCall') return 'Call'
    if (seen.has(name)) return name
    if (defs?.[name]) {
      const next = new Set(seen)
      next.add(name)
      return summarizeJsonSchemaProp(defs[name], defs, next)
    }
    return name
  }
  if (Array.isArray(schema.enum)) return schema.enum.map((v) => JSON.stringify(v)).join(' | ')
  if (schema.const !== undefined) return JSON.stringify(schema.const)
  if (Array.isArray(schema.anyOf)) {
    const parts = schema.anyOf.map((branch) => {
      if (branch.properties?.['@path']) return 'Binding'
      if (branch.properties?.path) return null
      if (branch.properties?.['@call']) return 'Call'
      return summarizeJsonSchemaProp(branch, defs, seen)
    })
    return [...new Set(parts.filter(Boolean))].join(' | ')
  }
  if (schema.type === 'array') {
    return `${summarizeJsonSchemaProp(schema.items, defs, seen)}[]`
  }
  return typeof schema.type === 'string' ? schema.type : 'object'
}

const A2UI_ENVELOPE_PROPS = new Set(['id', 'component', '@catalogId', '@accessibility'])

function formatA2uiCatalog(doc, version, componentName, format) {
  const componentEntries = Object.entries(doc.components ?? {})
  const functionEntries = Object.entries(doc.functions ?? {})

  if (componentName) {
    const schema = doc.components[componentName]
    if (format === 'json') {
      const $defs = collectReferencedDefs(schema, doc.$defs)
      return `${JSON.stringify(
        {
          $schema: doc.$schema,
          catalogId: doc.catalogId,
          protocolVersion: doc.protocolVersion,
          package: '@hozo/a2ui',
          version,
          component: componentName,
          schema,
          ...($defs ? { $defs } : {}),
        },
        null,
        2,
      )}\n`
    }

    const requiredSet = new Set(schema.required ?? [])
    const props = Object.entries(schema.properties ?? {}).filter(
      ([name]) => !A2UI_ENVELOPE_PROPS.has(name),
    )

    if (format === 'md') {
      const lines = [
        `## A2UI \`${componentName}\``,
        '',
        `Catalog: \`${doc.catalogId}\` (A2UI \`${doc.protocolVersion}\`, \`@hozo/a2ui@${version}\`)`,
      ]
      if (schema.description) lines.push('', schema.description)
      lines.push('', '| Prop | Required | Schema |', '| --- | --- | --- |')
      for (const [propName, propSchema] of props) {
        lines.push(
          `| \`${propName}\` | ${requiredSet.has(propName) ? 'yes' : 'no'} | \`${escapeCell(summarizeJsonSchemaProp(propSchema, doc.$defs))}\` |`,
        )
      }
      lines.push(
        '',
        'Strict schema (`additionalProperties: false`): raw `className` and `style` are rejected.',
      )
      return `${lines.join('\n')}\n`
    }

    const lines = [
      `A2UI ${componentName}  (${doc.catalogId}, @hozo/a2ui@${version})`,
      ...(schema.description ? ['', schema.description] : []),
      '',
      'Props:',
    ]
    const width = Math.max(
      1,
      ...props.map(([name]) => name.length + (requiredSet.has(name) ? 0 : 1)),
    )
    for (const [propName, propSchema] of props) {
      const label = `${propName}${requiredSet.has(propName) ? '' : '?'}`.padEnd(width)
      lines.push(`  ${label}  ${summarizeJsonSchemaProp(propSchema, doc.$defs)}`)
    }
    lines.push('', 'Strict schema: additionalProperties = false (className and style rejected).')
    return `${lines.join('\n')}\n`
  }

  if (format === 'json') {
    return `${JSON.stringify(doc, null, 2)}\n`
  }

  if (format === 'md') {
    const lines = [
      `# @hozo/a2ui@${version} catalog (\`${doc.catalogId}\`)`,
      '',
      `Protocol: A2UI \`${doc.protocolVersion}\` — ${componentEntries.length} semantic components, ${functionEntries.length} built-in functions, \`additionalProperties: false\`.`,
      '',
      '## Components',
      '',
      '| Component | Required props | Optional props | Description |',
      '| --- | --- | --- | --- |',
    ]
    for (const [name, schema] of componentEntries) {
      const requiredSet = new Set(schema.required ?? [])
      const propNames = Object.keys(schema.properties ?? {}).filter(
        (key) => !A2UI_ENVELOPE_PROPS.has(key),
      )
      const req = propNames
        .filter((key) => requiredSet.has(key))
        .map((key) => `\`${key}\``)
        .join(', ')
      const opt = propNames
        .filter((key) => !requiredSet.has(key))
        .map((key) => `\`${key}\``)
        .join(', ')
      lines.push(
        `| \`${name}\` | ${req || '—'} | ${opt || '—'} | ${escapeCell(schema.description ?? '')} |`,
      )
    }
    lines.push(
      '',
      '## Functions (`@call`)',
      '',
      '| Function | Return type | Description |',
      '| --- | --- | --- |',
    )
    for (const [name, fn] of functionEntries) {
      lines.push(`| \`${name}\` | \`${fn.returnType}\` | ${escapeCell(fn.description ?? '')} |`)
    }
    return `${lines.join('\n')}\n`
  }

  const lines = [
    `@hozo/a2ui@${version} (${doc.catalogId}, A2UI ${doc.protocolVersion})`,
    `${componentEntries.length} semantic components, ${functionEntries.length} built-in functions (additionalProperties: false)`,
    '',
    'Components:',
  ]
  const compWidth = Math.max(1, ...componentEntries.map(([name]) => name.length))
  for (const [name, schema] of componentEntries) {
    lines.push(`  ${name.padEnd(compWidth)}  ${schema.description ?? ''}`.trimEnd())
  }
  lines.push('', 'Functions (@call):')
  const fnWidth = Math.max(1, ...functionEntries.map(([name]) => name.length))
  for (const [name, fn] of functionEntries) {
    lines.push(`  ${name.padEnd(fnWidth)}  [${fn.returnType}]  ${fn.description ?? ''}`.trimEnd())
  }
  lines.push(
    '',
    'Run `hozo spec a2ui --format json` for the JSON Schema 2020-12 catalog, or `hozo spec a2ui <Component>` for details.',
  )
  return `${lines.join('\n')}\n`
}

/** Collect supporting types referenced by a component's prop types (including transitive refs). */
function referencedTypes(spec, component) {
  const byName = new Map(spec.types.map((t) => [t.name, t]))
  const found = new Map()
  const scan = (typeText, depth = 0) => {
    if (depth > 3) return
    for (const match of typeText.matchAll(/\b([A-Z][A-Za-z0-9_]*)\b/g)) {
      const candidate = match[1]
      const entry = byName.get(candidate)
      if (!entry || found.has(candidate)) continue
      found.set(candidate, entry)
      for (const field of entry.fields) scan(field.type, depth + 1)
    }
  }
  for (const prop of component.props) scan(prop.type)
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name))
}

const escapeCell = (text) =>
  String(text ?? '')
    .replaceAll('|', '\\|')
    .replaceAll('\n', ' ')

function formatIndex(spec, version, format) {
  const uiComponents = spec.components.filter((c) => c.package === '@hozo/ui')
  const coreComponents = spec.components.filter((c) => c.package === '@hozo/core')
  const counts = {
    components: spec.components.length,
    ui: uiComponents.length,
    core: coreComponents.length,
    types: spec.types.length,
    colors: spec.tokens.colors.length,
    radii: spec.tokens.radii.length,
    shadows: spec.tokens.shadows.length,
  }

  if (format === 'json') {
    return `${JSON.stringify(
      {
        schemaVersion: spec.schemaVersion,
        package: spec.package,
        version,
        counts,
        components: spec.components.map((c) => ({
          name: c.name,
          package: c.package,
          importPath: c.importPath,
          ...(c.summary ? { summary: c.summary } : {}),
          requiredProps: c.props.filter((p) => !p.optional).map((p) => p.name),
          slots: c.slots.map((s) => s.name),
        })),
      },
      null,
      2,
    )}\n`
  }

  if (format === 'md') {
    const lines = [
      `# @hozo/ui@${version} component spec`,
      '',
      `${counts.ui} \`@hozo/ui\` components, ${counts.core} \`@hozo/core\` primitives, ${counts.types} supporting types, and ${counts.colors} semantic colour tokens.`,
      '',
      '| Component | Import | Required props | Extra slots | Summary |',
      '| --- | --- | --- | --- | --- |',
    ]
    for (const c of spec.components) {
      const req = c.props
        .filter((p) => !p.optional)
        .map((p) => `\`${p.name}\``)
        .join(', ')
      const extraSlots = c.slots
        .filter((s) => s.name !== 'className')
        .map((s) => `\`${s.name}\``)
        .join(', ')
      lines.push(
        `| \`${c.name}\` | \`${c.importPath}\` | ${req || '—'} | ${extraSlots || '—'} | ${escapeCell(c.summary ?? '')} |`,
      )
    }
    return `${lines.join('\n')}\n`
  }

  const lines = [
    `@hozo/ui@${version} (${counts.ui} UI components, ${counts.core} core primitives, ${counts.types} types, ${counts.colors} color tokens)`,
    '',
  ]
  const width = Math.max(...spec.components.map((c) => c.name.length))
  const writeGroup = (title, items) => {
    lines.push(title)
    for (const c of items) {
      const importNote = c.importPath === '@hozo/ui/markdown' ? '[@hozo/ui/markdown]' : ''
      const details = [importNote, c.summary ?? ''].filter(Boolean).join('  ')
      lines.push(details ? `  ${c.name.padEnd(width)}  ${details}` : `  ${c.name}`)
    }
    lines.push('')
  }
  writeGroup('@hozo/ui:', uiComponents)
  writeGroup('@hozo/core:', coreComponents)
  lines.push('Run `hozo spec <Component>`, `hozo spec tokens`, or `hozo spec types` for details.')
  return `${lines.join('\n')}\n`
}

function formatComponent(spec, version, component, format) {
  const types = referencedTypes(spec, component)
  if (format === 'json') {
    return `${JSON.stringify(
      {
        schemaVersion: spec.schemaVersion,
        package: spec.package,
        version,
        component,
        types,
      },
      null,
      2,
    )}\n`
  }

  if (format === 'md') {
    const lines = [
      `## \`${component.name}\``,
      '',
      `Import: \`import { ${component.name} } from '${component.importPath}'\``,
    ]
    if (component.summary) lines.push('', component.summary)
    if (component.props.length > 0) {
      lines.push('', '| Prop | Type | Default | Notes |', '| --- | --- | --- | --- |')
      for (const p of component.props) {
        lines.push(
          `| \`${p.name}${p.optional ? '?' : ''}\` | \`${escapeCell(p.type)}\` | ${p.default !== undefined ? `\`${escapeCell(p.default)}\`` : '—'} | ${escapeCell(p.description ?? '')} |`,
        )
      }
    }
    if (component.slots.length > 0) {
      lines.push('', `Styling slots: ${component.slots.map((s) => `\`${s.name}\``).join(', ')}`)
    }
    if (component.a11y.props.length > 0) {
      lines.push(
        '',
        `Accessibility: ${component.a11y.props.map((p) => `\`${p}\``).join(', ')}${component.a11y.requiresLabel ? ' (`accessibilityLabel` required)' : ''}`,
      )
    }
    if (types.length > 0) {
      lines.push('', '### Supporting types', '')
      for (const t of types) {
        const fields = t.fields
          .map((f) => `${f.name}${f.optional ? '?' : ''}: ${f.type}`)
          .join('; ')
        lines.push(`- \`${t.name}\`: \`{ ${escapeCell(fields)} }\``)
      }
    }
    return `${lines.join('\n')}\n`
  }

  const lines = [
    `${component.name}  (${component.importPath})`,
    `import { ${component.name} } from '${component.importPath}'`,
  ]
  if (component.summary) lines.push('', component.summary)

  if (component.props.length > 0) {
    lines.push('', 'Props:')
    const width = Math.max(...component.props.map((p) => p.name.length + (p.optional ? 1 : 0)))
    for (const p of component.props) {
      const label = `${p.name}${p.optional ? '?' : ''}`.padEnd(width)
      const def = p.default !== undefined ? `  [default: ${p.default}]` : ''
      const note = p.description ? `  -- ${p.description}` : ''
      lines.push(`  ${label}  ${p.type}${def}${note}`)
    }
  } else {
    lines.push('', 'Props: (none)')
  }

  if (component.slots.length > 0) {
    lines.push('', `Slots: ${component.slots.map((s) => s.name).join(', ')}`)
  }
  if (component.a11y.props.length > 0) {
    lines.push(
      `Accessibility: ${component.a11y.props.join(', ')}${component.a11y.requiresLabel ? ' (accessibilityLabel required)' : ''}`,
    )
  }
  if (types.length > 0) {
    lines.push('', 'Types:')
    for (const t of types) {
      const fields = t.fields.map((f) => `${f.name}${f.optional ? '?' : ''}: ${f.type}`).join('; ')
      lines.push(`  ${t.name}: { ${fields} }`)
    }
  }
  return `${lines.join('\n')}\n`
}

function filterTokens(tokens, query) {
  if (!query) return tokens
  const needle = query.trim().toLowerCase()
  if (needle === 'colors' || needle === 'colours' || needle === 'color') {
    return { ...tokens, radii: [], shadows: [] }
  }
  if (needle === 'radii' || needle === 'radius') {
    return { ...tokens, colors: [], shadows: [] }
  }
  if (needle === 'shadows' || needle === 'shadow') {
    return { ...tokens, colors: [], radii: [] }
  }
  return {
    stylesheet: tokens.stylesheet,
    colors: tokens.colors.filter(
      (c) =>
        c.group.toLowerCase() === needle ||
        c.name.toLowerCase().includes(needle) ||
        c.cssVar.toLowerCase().includes(needle),
    ),
    radii: tokens.radii.filter(
      (r) => r.name.toLowerCase().includes(needle) || r.cssVar.toLowerCase().includes(needle),
    ),
    shadows: tokens.shadows.filter(
      (s) => s.name.toLowerCase().includes(needle) || s.cssVar.toLowerCase().includes(needle),
    ),
  }
}

function formatTokens(spec, version, tokens, format) {
  if (format === 'json') {
    return `${JSON.stringify(
      {
        schemaVersion: spec.schemaVersion,
        package: spec.package,
        version,
        ...tokens,
      },
      null,
      2,
    )}\n`
  }

  if (format === 'md') {
    const lines = [`## Semantic tokens (\`${tokens.stylesheet}\`)`, '']
    if (tokens.colors.length > 0) {
      lines.push(
        '### Colours',
        '',
        '| Token | Group | Light | Dark | CSS variable |',
        '| --- | --- | --- | --- | --- |',
      )
      for (const c of tokens.colors) {
        lines.push(
          `| \`${c.name}\` | ${c.group} | \`${c.light.hex}\` | ${c.dark ? `\`${c.dark.hex}\`` : '—'} | \`${c.cssVar}\` |`,
        )
      }
      lines.push('')
    }
    if (tokens.radii.length > 0 || tokens.shadows.length > 0) {
      lines.push(
        '### Radii & shadows',
        '',
        '| Token | Kind | Value | CSS variable |',
        '| --- | --- | --- | --- |',
      )
      for (const r of tokens.radii) {
        lines.push(`| \`${r.name}\` | radius | \`${r.px}px\` | \`${r.cssVar}\` |`)
      }
      for (const s of tokens.shadows) {
        lines.push(`| \`${s.name}\` | shadow | \`${escapeCell(s.value)}\` | \`${s.cssVar}\` |`)
      }
      lines.push('')
    }
    return `${lines.join('\n').trimEnd()}\n`
  }

  const lines = [`Semantic tokens (${tokens.stylesheet})`, '']
  if (tokens.colors.length > 0) {
    lines.push('Colors:')
    const width = Math.max(...tokens.colors.map((c) => c.name.length))
    for (const c of tokens.colors) {
      const dark = c.dark ? `  dark ${c.dark.hex}` : ''
      lines.push(
        `  ${c.name.padEnd(width)}  [${c.group.padEnd(7)}]  light ${c.light.hex}${dark}  (${c.cssVar})`,
      )
    }
    lines.push('')
  }
  if (tokens.radii.length > 0) {
    lines.push('Radii:')
    const width = Math.max(...tokens.radii.map((r) => r.name.length))
    for (const r of tokens.radii) {
      lines.push(`  ${r.name.padEnd(width)}  ${r.px}px  (${r.cssVar})`)
    }
    lines.push('')
  }
  if (tokens.shadows.length > 0) {
    lines.push('Shadows:')
    for (const s of tokens.shadows) {
      lines.push(`  ${s.name}  ${s.value}  (${s.cssVar})`)
    }
    lines.push('')
  }
  return `${lines.join('\n').trimEnd()}\n`
}

function formatTypes(spec, version, typeEntry, format) {
  if (typeEntry) {
    if (format === 'json') {
      return `${JSON.stringify(
        {
          schemaVersion: spec.schemaVersion,
          package: spec.package,
          version,
          type: typeEntry,
        },
        null,
        2,
      )}\n`
    }
    if (format === 'md') {
      const lines = [
        `## \`${typeEntry.name}\``,
        '',
        '| Field | Type | Notes |',
        '| --- | --- | --- |',
      ]
      for (const f of typeEntry.fields) {
        lines.push(
          `| \`${f.name}${f.optional ? '?' : ''}\` | \`${escapeCell(f.type)}\` | ${escapeCell(f.description ?? '')} |`,
        )
      }
      return `${lines.join('\n')}\n`
    }
    const lines = [typeEntry.name, '']
    const width = Math.max(...typeEntry.fields.map((f) => f.name.length + (f.optional ? 1 : 0)))
    for (const f of typeEntry.fields) {
      const label = `${f.name}${f.optional ? '?' : ''}`.padEnd(width)
      const note = f.description ? `  -- ${f.description}` : ''
      lines.push(`  ${label}  ${f.type}${note}`)
    }
    return `${lines.join('\n')}\n`
  }

  if (format === 'json') {
    return `${JSON.stringify(
      {
        schemaVersion: spec.schemaVersion,
        package: spec.package,
        version,
        types: spec.types,
      },
      null,
      2,
    )}\n`
  }
  if (format === 'md') {
    const lines = ['## Supporting types', '']
    for (const t of spec.types) {
      const fields = t.fields.map((f) => `${f.name}${f.optional ? '?' : ''}: ${f.type}`).join('; ')
      lines.push(`- \`${t.name}\`: \`{ ${escapeCell(fields)} }\``)
    }
    return `${lines.join('\n')}\n`
  }
  const lines = [`Supporting types (${spec.types.length})`, '']
  for (const t of spec.types) {
    const fields = t.fields.map((f) => `${f.name}${f.optional ? '?' : ''}: ${f.type}`).join('; ')
    lines.push(`  ${t.name}: { ${fields} }`)
  }
  return `${lines.join('\n')}\n`
}

/**
 * Exit codes as every `hozo` command; `spec` has no findings, so it is `0` or `2`.
 */
export async function runSpec(argv, io, cwd = process.cwd()) {
  let format = 'text'
  let project = cwd
  const positionals = []

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument === '--help' || argument === '-h') {
      io.stdout.write(`${help}\n`)
      return { exit: 0 }
    }
    if (argument === '--format') {
      format = argv[++index]
      if (format !== 'text' && format !== 'json' && format !== 'md') {
        return {
          exit: 2,
          error: { message: '--format takes text, json, or md', code: 'unknown-option' },
        }
      }
    } else if (argument === '--project') {
      const dir = argv[++index]
      if (!dir) {
        return {
          exit: 2,
          error: { message: '--project takes a directory path', code: 'unknown-option' },
        }
      }
      project = path.resolve(cwd, dir)
    } else if (argument.startsWith('-')) {
      return {
        exit: 2,
        error: { message: `Unknown option ${argument}`, code: 'unknown-option' },
      }
    } else {
      positionals.push(argument)
    }
  }

  if (positionals.length > 2) {
    return {
      exit: 2,
      error: { message: `Unexpected argument ${positionals[2]}`, code: 'unexpected-argument' },
    }
  }

  const [target, subtarget] = positionals
  if (target && target.toLowerCase() === 'a2ui') {
    const loadedA2ui = await loadA2uiCatalog(project)
    if (loadedA2ui.error) return { exit: 2, error: loadedA2ui.error }
    const { doc, version } = loadedA2ui
    if (!subtarget) {
      io.stdout.write(formatA2uiCatalog(doc, version, undefined, format))
      return { exit: 0 }
    }
    const componentNames = Object.keys(doc.components ?? {})
    const wantedKey = normalizeKey(subtarget)
    const matched = componentNames.find((name) => normalizeKey(name) === wantedKey)
    if (!matched) {
      const near = nearest(componentNames, subtarget)
      return {
        exit: 2,
        error: {
          message: `No A2UI catalog component ${subtarget}.${near.length ? ` Did you mean ${near.join(', ')}?` : ''} Run \`hozo spec a2ui\` for the list`,
          code: 'unknown-component',
        },
      }
    }
    io.stdout.write(formatA2uiCatalog(doc, version, matched, format))
    return { exit: 0 }
  }

  const loaded = loadUiSpec(project)
  if (loaded.error) return { exit: 2, error: loaded.error }
  const { spec, version } = loaded

  if (!target) {
    io.stdout.write(formatIndex(spec, version, format))
    return { exit: 0 }
  }

  const lowerTarget = target.toLowerCase()
  if (lowerTarget === 'tokens' || lowerTarget === 'token') {
    const filtered = filterTokens(spec.tokens, subtarget)
    if (
      filtered.colors.length === 0 &&
      filtered.radii.length === 0 &&
      filtered.shadows.length === 0
    ) {
      return {
        exit: 2,
        error: {
          message: `No theme token matches ${subtarget}. Run \`hozo spec tokens\` for the list`,
          code: 'unknown-token',
        },
      }
    }
    io.stdout.write(formatTokens(spec, version, filtered, format))
    return { exit: 0 }
  }

  if (lowerTarget === 'types' || lowerTarget === 'type') {
    if (!subtarget) {
      io.stdout.write(formatTypes(spec, version, undefined, format))
      return { exit: 0 }
    }
    const wantedKey = normalizeKey(subtarget)
    const entry = spec.types.find((t) => normalizeKey(t.name) === wantedKey)
    if (!entry) {
      const near = nearest(
        spec.types.map((t) => t.name),
        subtarget,
      )
      return {
        exit: 2,
        error: {
          message: `No supporting type ${subtarget}.${near.length ? ` Did you mean ${near.join(', ')}?` : ''} Run \`hozo spec types\` for the list`,
          code: 'unknown-type',
        },
      }
    }
    io.stdout.write(formatTypes(spec, version, entry, format))
    return { exit: 0 }
  }

  if (subtarget !== undefined) {
    return {
      exit: 2,
      error: { message: `Unexpected argument ${subtarget}`, code: 'unexpected-argument' },
    }
  }

  const wantedKey = normalizeKey(target)
  const component = spec.components.find((c) => normalizeKey(c.name) === wantedKey)
  if (!component) {
    const near = nearest(
      spec.components.map((c) => c.name),
      target,
    )
    return {
      exit: 2,
      error: {
        message: `No component ${target}.${near.length ? ` Did you mean ${near.join(', ')}?` : ''} Run \`hozo spec\` for the list`,
        code: 'unknown-component',
      },
    }
  }

  io.stdout.write(formatComponent(spec, version, component, format))
  return { exit: 0 }
}

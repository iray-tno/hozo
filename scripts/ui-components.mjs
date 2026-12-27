// Unified Component & Token Spec generator (#2572).
//
//   pnpm docs:components           # regenerate spec.json, COMPONENTS.md, docs/components.md, landing reference
//   pnpm docs:components --check   # verify all generated files match source; exit 1 on drift
//
// Extracts one canonical machine-readable Spec IR (`packages/ui/spec.json`)
// from `@hozo/ui`, `@hozo/ui/markdown`, `@hozo/core`, and `@hozo/ui/theme.css`,
// then renders every human and coding-agent reference from that same structure
// so none of them can drift apart.

import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  COMPONENT_GROUPS,
  componentPages,
  pagesInGroup,
  summaryOf,
} from '../apps/landing/scripts/component-pages.mjs'
import { loadTheme } from '../packages/tailwind/src/theme.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export const OUTPUTS = {
  specJson: path.join(root, 'packages/ui/spec.json'),
  componentsMd: path.join(root, 'packages/ui/COMPONENTS.md'),
  docsManual: path.join(root, 'docs/components.md'),
  landingManual: path.join(root, 'apps/landing/src/content/docs/docs/reference/components.md'),
  landingOverview: path.join(root, 'apps/landing/src/content/docs/docs/components/index.md'),
}

export const SPEC_SCHEMA_VERSION = 1

// The root's TypeScript 7 has no compiler API; the site's 5 does.
const ts = createRequire(path.join(root, 'apps/landing/package.json'))('typescript')
const { SymbolFlags, TypeFlags, TypeFormatFlags } = ts

/** Props a package that is not the component's own declares, and is worth naming. */
const ALWAYS = 'onPress children value onChangeText placeholder disabled href'.split(' ')
/** Styling slots extracted separately into `slots[]` rather than mixed into `props[]`. */
const SLOT_PROP = /^className$|ClassName$/
/** Test hooks, raw Style objects, and responder internals omitted from the concise prop list. */
const OMITTED = /ClassName$|^className|Style$|^style$|^testID$|Look$|^indicator$|Responder/
const A11Y_PROP = /^(?:accessibility[A-Z]|aria-|role$|alt$|live$)/
const EVENT_PROP = /^on[A-Z]/
const CORE = [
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
]
/** What a screen says with those. They take React Native's other props as well. */
const CORE_PROPS =
  'children level ordered onPress disabled href src alt width height horizontal numberOfLines selectable role accessibilityRole accessibilityLabel accessibilityState'.split(
    ' ',
  )
const REACT_NODE = /string \| number \| bigint \| boolean \| ReactElement<.*?AwaitedReactNode>/g

const optional = (symbol) => Boolean(symbol.flags & SymbolFlags.Optional)
const fileOf = (symbol) => symbol?.declarations?.[0]?.getSourceFile().fileName ?? ''

function tidyText(text) {
  return text
    .replace(REACT_NODE, 'ReactNode')
    .replaceAll('NonNullable<T>', 'T')
    .replaceAll('boolean | true', 'boolean')
    .replaceAll(' | undefined', '')
    .replaceAll('MouseEventHandler<HTMLElement>', '() => void')
    .replaceAll('(event: MouseEvent<HTMLElement, MouseEvent>) => void', '() => void')
    .replace(/\bHozo([A-Z])/g, '$1')
}

function firstSentence(raw) {
  if (!raw) return undefined
  const firstParagraph = raw.trim().split(/\r?\n\s*\r?\n/)[0] ?? ''
  const singleLine = firstParagraph.replace(/\s+/g, ' ').trim()
  if (!singleLine) return undefined
  const match = /^(.+?\.)(?:\s|$)/.exec(singleLine)
  const sentence = (match ? match[1] : singleLine).trim()
  return sentence.length > 220 ? `${sentence.slice(0, 217)}...` : sentence
}

function leadingFileSummary(sourceFile) {
  const full = sourceFile.getFullText()
  const match = /^\s*\/\*\*([\s\S]*?)\*\//.exec(full)
  if (!match) return undefined
  const cleaned = match[1]
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\*\s?/, ''))
    .join('\n')
  return firstSentence(cleaned)
}

/**
 * What a `@hozo/ui` component is, for someone choosing one: its docs page's own
 * description. The comment at the top of its source is written for whoever
 * edits it. A part shares the page of the component it belongs to.
 */
const UI_SUMMARIES = new Map()
for (const page of componentPages) {
  const [main, ...parts] = page.api ?? []
  if (main) UI_SUMMARIES.set(main, summaryOf(page))
  for (const part of parts) UI_SUMMARIES.set(part, `Used with \`${main}\`.`)
}
// Where a page is about two components, or a component has no page.
for (const [name, summary] of Object.entries({
  Form: 'A form that submits through one path.',
  Field: 'A label, a description and an error, wired to the control inside it.',
  InputGroupStart: 'What sits before the field in an `InputGroup`.',
  InputGroupEnd: 'What sits after the field in an `InputGroup`.',
  Toaster: 'Draws the messages `useToast()` sends, in a corner of the screen.',
  ToastProvider: 'Holds the messages and times them. `useToast()` needs one above it.',
  CodeClipboardProvider: 'Gives `CodeBlock` a clipboard to copy to on React Native.',
  ErrorBoundary: 'Shows a fallback in place of children that threw while rendering.',
  ErrorFallback: 'The message and retry button `ErrorBoundary` shows, on their own.',
})) {
  UI_SUMMARIES.set(name, summary)
}

function literalDefaultsFor(symbol) {
  const defaults = new Map()
  const declarations = symbol.declarations ?? []
  for (const decl of declarations) {
    let fn = decl
    if (ts.isVariableDeclaration(decl) && decl.initializer) {
      if (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer)) {
        fn = decl.initializer
      }
    }
    if (!(ts.isFunctionDeclaration(fn) || ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) {
      continue
    }
    const firstParam = fn.parameters?.[0]
    if (!firstParam || !ts.isObjectBindingPattern(firstParam.name)) continue
    for (const element of firstParam.name.elements) {
      if (!element.initializer) continue
      const propName = element.propertyName
        ? element.propertyName.getText()
        : ts.isIdentifier(element.name)
          ? element.name.text
          : undefined
      if (!propName) continue
      const init = element.initializer
      if (
        ts.isStringLiteral(init) ||
        ts.isNoSubstitutionTemplateLiteral(init) ||
        ts.isNumericLiteral(init) ||
        init.kind === ts.SyntaxKind.TrueKeyword ||
        init.kind === ts.SyntaxKind.FalseKeyword
      ) {
        defaults.set(propName, init.getText())
      } else if (
        ts.isPrefixUnaryExpression(init) &&
        init.operator === ts.SyntaxKind.MinusToken &&
        ts.isNumericLiteral(init.operand)
      ) {
        defaults.set(propName, init.getText())
      }
    }
  }
  return defaults
}

function extractLiteralValues(type, checker) {
  const members = type.isUnion() ? type.types : [type]
  const nonUndefined = members.filter((member) => !(member.flags & TypeFlags.Undefined))
  if (nonUndefined.length === 0) return undefined
  const hasTrue = nonUndefined.some(
    (m) => (m.flags & TypeFlags.BooleanLiteral) !== 0 && checker.typeToString(m) === 'true',
  )
  const hasFalse = nonUndefined.some(
    (m) => (m.flags & TypeFlags.BooleanLiteral) !== 0 && checker.typeToString(m) === 'false',
  )
  // Plain `boolean` alone is not a bounded enum; keep `values` for named string/number/mixed literal unions.
  if (nonUndefined.every((m) => (m.flags & TypeFlags.BooleanLiteral) !== 0)) return undefined
  if (!nonUndefined.every((m) => m.isLiteral() || (m.flags & TypeFlags.BooleanLiteral) !== 0)) {
    return undefined
  }
  const values = []
  let emittedBool = false
  for (const member of nonUndefined) {
    if (member.isStringLiteral()) values.push(member.value)
    else if (member.isNumberLiteral()) values.push(member.value)
    else if (member.flags & TypeFlags.BooleanLiteral) {
      if (hasTrue && hasFalse) {
        if (!emittedBool) {
          values.push(false, true)
          emittedBool = true
        }
      } else {
        values.push(checker.typeToString(member) === 'true')
      }
    }
  }
  return values.sort((a, b) => String(a).localeCompare(String(b), 'en', { numeric: true }))
}

function classifyTokenGroup(tokenName) {
  const rest = tokenName.replace(/^hozo-/, '')
  if (rest.startsWith('surface')) return 'surface'
  if (rest.startsWith('border')) return 'border'
  if (rest.startsWith('text')) return 'text'
  if (rest.startsWith('accent') || rest === 'on-accent' || rest === 'focus') return 'accent'
  if (rest.startsWith('danger') || rest === 'on-danger') return 'danger'
  if (rest.startsWith('code-')) return 'code'
  return 'other'
}

async function extractTokens() {
  const themeDir = path.join(root, 'packages/ui/src')
  const theme = await loadTheme('@import "tailwindcss";\n@import "./theme.css";', themeDir)

  const colors = theme.colors
    .filter((entry) => entry.token.startsWith('hozo-'))
    .map((entry) => ({
      name: entry.token,
      cssVar: `--color-${entry.token}`,
      group: classifyTokenGroup(entry.token),
      light: { hex: entry.hex, css: entry.oklch },
      ...(entry.dark ? { dark: { hex: entry.dark.hex, css: entry.dark.oklch } } : {}),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))

  const radii = (theme.radii ?? [])
    .filter((entry) => entry.name.startsWith('hozo-'))
    .map((entry) => ({
      name: entry.name,
      cssVar: `--radius-${entry.name}`,
      px: entry.px,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))

  const shadows = (theme.shadows ?? [])
    .filter((entry) => entry.name.startsWith('hozo-'))
    .map((entry) => ({
      name: entry.name,
      cssVar: `--shadow-${entry.name}`,
      value: entry.value,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))

  return {
    stylesheet: '@hozo/ui/theme.css',
    colors,
    radii,
    shadows,
  }
}

/**
 * Builds the canonical machine-readable Component & Token Spec IR (`packages/ui/spec.json`).
 */
export async function buildUiSpec() {
  const ui = path.join(root, 'packages/ui')
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile(path.join(ui, 'tsconfig.json'), ts.sys.readFile).config,
    ts.sys,
    ui,
  )
  const uiIndex = path.join(ui, 'src/index.ts')
  const uiMarkdown = path.join(ui, 'src/markdown.tsx')
  const coreTypes = path.join(root, 'packages/core/dist/index.d.ts')
  const program = ts.createProgram([uiIndex, uiMarkdown, coreTypes], {
    ...config.options,
    noEmit: true,
  })
  const checker = program.getTypeChecker()

  /** Supporting object types referenced by component props, by name. */
  const typesMap = new Map()

  function note(type, depth = 0) {
    if (depth > 4) return
    if (type.isUnion()) {
      for (const member of type.types) note(member, depth + 1)
      return
    }
    if (checker.isArrayType(type)) {
      for (const item of checker.getTypeArguments(type)) note(item, depth + 1)
      return
    }
    // What a callback hands over: `onChange: (date: CalendarDate) => void`.
    for (const signature of type.getCallSignatures())
      for (const parameter of signature.getParameters())
        note(checker.getTypeOfSymbol(parameter), depth + 1)
    const symbol = type.aliasSymbol ?? type.symbol
    const name = symbol?.name
    if (!name || typesMap.has(name) || name.startsWith('__')) return
    if (!/\/packages\//.test(fileOf(symbol)) || /Props$|Look$|Classes$/.test(name)) return
    const props = type.getProperties()
    if (!props.length || props.length > 14) return
    typesMap.set(name, null)
    const fields = props.map((prop) => {
      const propType = checker.getTypeOfSymbol(prop)
      const values = extractLiteralValues(propType, checker)
      const description = firstSentence(
        ts.displayPartsToString(prop.getDocumentationComment(checker)),
      )
      return {
        name: prop.name,
        optional: optional(prop),
        type: tidyText(show(propType)),
        ...(values ? { values } : {}),
        ...(description ? { description } : {}),
      }
    })
    typesMap.set(name, { name: tidyText(name), fields })
  }

  function show(type) {
    note(type)
    if (type.isUnion()) {
      const members = type.types.filter((member) => !(member.flags & TypeFlags.Undefined))
      if (members.every((member) => member.flags & TypeFlags.BooleanLiteral)) return 'boolean'
      // The checker's order follows type ids, which an unrelated edit can move.
      if (members.every((member) => member.isLiteral() || member.flags & TypeFlags.BooleanLiteral))
        return members
          .map((member) => checker.typeToString(member))
          .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
          .join(' | ')
          .replace('false | true', 'boolean')
    }
    return checker.typeToString(
      checker.getNonNullableType(type),
      undefined,
      TypeFormatFlags.NoTruncation,
    )
  }

  function extractEntry(entryPath, { pkg, importPath, listed, only }) {
    const items = []
    const sourceFile = program.getSourceFile(entryPath)
    if (!sourceFile) {
      throw new Error(`Could not load TypeScript source file for spec extraction: ${entryPath}`)
    }
    const moduleSymbol = checker.getSymbolAtLocation(sourceFile)
    for (const exported of checker.getExportsOfModule(moduleSymbol)) {
      const { name } = exported
      if (only ? !only.includes(name) : !/^[A-Z]/.test(name) || name.startsWith('Hozo')) continue
      const symbol =
        exported.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported
      if (!(symbol.flags & SymbolFlags.Value)) continue
      // Of several signatures the last takes every shape of the props. TypeScript
      // reads that one too, for `ComponentProps<typeof Combobox>`.
      const signature = checker.getTypeOfSymbol(symbol).getCallSignatures().at(-1)
      const parameter = signature?.getParameters()[0]
      const paramType = parameter && checker.getTypeOfSymbol(parameter)
      const defaults = literalDefaultsFor(symbol)

      const propMap = new Map()
      const slotMap = new Map()
      const allMembers = paramType?.isUnion() ? paramType.types : paramType ? [paramType] : []

      for (const member of allMembers) {
        for (const prop of member.getProperties()) {
          if (SLOT_PROP.test(prop.name)) {
            if (!slotMap.has(prop.name)) {
              const propType = checker.getTypeOfSymbol(prop)
              const description = firstSentence(
                ts.displayPartsToString(prop.getDocumentationComment(checker)),
              )
              slotMap.set(prop.name, {
                name: prop.name,
                optional: optional(prop),
                type: tidyText(show(propType)),
                ...(description ? { description } : {}),
              })
            }
            continue
          }
          if (OMITTED.test(prop.name) || !listed(prop)) continue
          const propType = checker.getTypeOfSymbol(prop)
          const text = tidyText(show(propType))
          const values = extractLiteralValues(propType, checker)
          const description = firstSentence(
            ts.displayPartsToString(prop.getDocumentationComment(checker)),
          )
          const seen = propMap.get(prop.name)
          if (!seen) {
            propMap.set(prop.name, {
              name: prop.name,
              optional: optional(prop),
              texts: [text],
              values,
              defaultValue: defaults.get(prop.name),
              description,
            })
          } else {
            if (!seen.texts.includes(text)) seen.texts.push(text)
            if (values && seen.values) {
              const merged = [...new Set([...seen.values, ...values])].sort((a, b) =>
                String(a).localeCompare(String(b), 'en', { numeric: true }),
              )
              seen.values = merged
            } else if (!values) {
              seen.values = undefined
            }
            if (!seen.description && description) seen.description = description
          }
        }
      }

      const props = [...propMap.values()]
        .sort((a, b) => Number(a.optional) - Number(b.optional))
        .map((p) => {
          const kind = A11Y_PROP.test(p.name) ? 'a11y' : EVENT_PROP.test(p.name) ? 'event' : 'prop'
          return {
            name: p.name,
            optional: p.optional,
            type: tidyText(p.texts.join(' | ')),
            ...(p.values ? { values: p.values } : {}),
            ...(p.defaultValue !== undefined ? { default: p.defaultValue } : {}),
            ...(p.description ? { description: p.description } : {}),
            kind,
          }
        })

      const slots = [...slotMap.values()].sort((a, b) => {
        if (a.name === 'className') return -1
        if (b.name === 'className') return 1
        return a.name.localeCompare(b.name)
      })

      const a11yProps = props.filter((p) => p.kind === 'a11y').map((p) => p.name)
      const labelProp = props.find((p) => p.name === 'accessibilityLabel')
      const requiresLabel = Boolean(labelProp && !labelProp.optional)

      if (pkg === '@hozo/ui' && !UI_SUMMARIES.has(name)) {
        throw new Error(
          `${name} is in no page's \`api\` list under docs/components, and has no summary in ui-components.mjs`,
        )
      }

      const declFile = fileOf(symbol)
      const relSource =
        pkg === '@hozo/ui' && declFile
          ? path.relative(ui, declFile).replaceAll('\\', '/')
          : undefined
      const symbolDoc = firstSentence(
        ts.displayPartsToString(symbol.getDocumentationComment(checker)),
      )
      const declSourceFile = symbol.declarations?.[0]?.getSourceFile()
      const fileDoc = declSourceFile ? leadingFileSummary(declSourceFile) : undefined
      const summary = pkg === '@hozo/ui' ? UI_SUMMARIES.get(name) : (symbolDoc ?? fileDoc)

      items.push({
        name,
        package: pkg,
        importPath,
        ...(relSource ? { sourceFile: relSource } : {}),
        ...(summary ? { summary } : {}),
        props,
        slots,
        a11y: {
          props: a11yProps,
          requiresLabel,
        },
      })
    }
    return items.sort((a, b) => a.name.localeCompare(b.name))
  }

  const own = /\/packages\/(ui|patterns|form|typography)\/|\/semantics\/.*breadcrumb/i
  const uiComponents = [
    ...extractEntry(uiIndex, {
      pkg: '@hozo/ui',
      importPath: '@hozo/ui',
      listed: (prop) => own.test(fileOf(prop)) || ALWAYS.includes(prop.name),
    }),
    ...extractEntry(uiMarkdown, {
      pkg: '@hozo/ui',
      importPath: '@hozo/ui/markdown',
      listed: (prop) => own.test(fileOf(prop)) || ALWAYS.includes(prop.name),
    }),
  ].sort((a, b) => a.name.localeCompare(b.name))

  const coreComponents = extractEntry(coreTypes, {
    pkg: '@hozo/core',
    importPath: '@hozo/core',
    listed: (prop) => CORE_PROPS.includes(prop.name),
    only: CORE,
  })

  const types = [...typesMap.values()].filter(Boolean).sort((a, b) => a.name.localeCompare(b.name))

  const tokens = await extractTokens()

  return {
    schemaVersion: SPEC_SCHEMA_VERSION,
    package: '@hozo/ui',
    components: [...uiComponents, ...coreComponents],
    types,
    tokens,
  }
}

export function serializeUiSpec(spec) {
  return `${JSON.stringify(spec, null, 2)}\n`
}

function formatCompactComponentLine(component) {
  const list = component.props.map((p) => `${p.name}${p.optional ? '?' : ''}: ${p.type}`)
  const importSuffix =
    component.importPath === '@hozo/ui/markdown' ? ' (from @hozo/ui/markdown)' : ''
  return list.length
    ? `${component.name}${importSuffix}: ${list.join('; ')}`
    : `${component.name}${importSuffix}`
}

function formatCompactTypeLine(typeEntry) {
  const fields = typeEntry.fields.map((f) => `${f.name}${f.optional ? '?' : ''}: ${f.type}`)
  return `${typeEntry.name}: { ${fields.join('; ')} }`
}

/** Renders the compact coding-agent cheatsheet (`packages/ui/COMPONENTS.md`) from the Spec IR. */
export function renderComponentsMd(spec) {
  const uiLines = spec.components
    .filter((c) => c.package === '@hozo/ui')
    .map(formatCompactComponentLine)
  const coreLines = spec.components
    .filter((c) => c.package === '@hozo/core')
    .map(formatCompactComponentLine)
  const typeLines = spec.types.map(formatCompactTypeLine)
  const colorList = spec.tokens.colors.map((c) => c.name).join(', ')
  const radiusList = spec.tokens.radii.map((r) => `${r.name} (${r.px}px)`).join(', ')
  const shadowList = spec.tokens.shadows.map((s) => s.name).join(', ')

  return `# Components

<!-- Generated by scripts/ui-components.mjs from the types. Do not edit. -->

Every component and its props, in one file for coding agents. \`?\` marks an optional prop. Most components also take \`className\` (Tailwind). For exact slots, structured JSON, or per-component CLI lookup, read \`@hozo/ui/spec.json\` or run \`hozo spec <Component>\`.

## \`@hozo/ui\`

\`\`\`ts
${uiLines.join('\n')}
\`\`\`

## \`@hozo/core\`

The layout, landmark (\`Main\`, \`Header\`, \`Nav\`, \`Section\`, \`Article\`, \`Aside\`, \`Footer\`), and structure (\`Heading\`, \`Link\`, \`List\`, \`ListItem\`) primitives. They run on React Native too, so write these rather than HTML tags (use \`Main\` for the primary page region rather than \`View\`). They take React Native's other props too.

\`\`\`ts
${coreLines.join('\n')}
\`\`\`

## Semantic tokens (\`@hozo/ui/theme.css\`)

Every \`hozo-*\` colour token carries a paired \`--dark\` value that switches automatically under \`prefers-color-scheme: dark\`. Use \`bg-hozo-surface\` / \`bg-hozo-surface-sunken\` for page and card backgrounds rather than hardcoded light fills (\`bg-white\`, hex literals) so \`@hozo/ui\` text keeps contrast in dark mode.

- Colors (light + \`--dark\`): ${colorList}
- Radii: ${radiusList}
- Shadows: ${shadowList}

## Types

\`\`\`ts
${typeLines.join('\n')}
\`\`\`
`
}

const escapeCell = (text) =>
  String(text ?? '')
    .replaceAll('|', '\\|')
    .replaceAll('\n', ' ')

/** Renders the full human-readable component props and tokens manual from the Spec IR. */
export function renderComponentsManual(spec, { frontmatter = false } = {}) {
  const uiComponents = spec.components.filter((c) => c.package === '@hozo/ui')
  const coreComponents = spec.components.filter((c) => c.package === '@hozo/core')
  const lines = []

  if (frontmatter) {
    lines.push(
      '---',
      'title: "Component props and tokens"',
      'description: "Generated API specification for every @hozo/ui component, layout primitive, styling slot, and semantic theme token."',
      'sidebar:',
      '  order: 2',
      '---',
      '',
    )
  } else {
    lines.push('# Component props and tokens', '')
  }

  lines.push(
    '<!-- Generated by scripts/ui-components.mjs from @hozo/ui types and theme.css. Do not edit. -->',
    '',
    `${uiComponents.length} \`@hozo/ui\` components, ${coreComponents.length} \`@hozo/core\` layout primitives, ${spec.types.length} supporting types, and ${spec.tokens.colors.length} semantic colour tokens, extracted directly from source.`,
    '',
    'Machine-readable spec: `packages/ui/spec.json` (`@hozo/ui/spec.json`). Targeted lookup: `hozo spec <Component>` or `hozo spec tokens`.',
    '',
    '## `@hozo/ui` overview',
    '',
    '| Component | Import | Required props | Extra slots | Summary |',
    '| --- | --- | --- | --- | --- |',
  )

  for (const c of uiComponents) {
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

  lines.push('', '## `@hozo/ui` components', '')

  for (const c of uiComponents) {
    lines.push(`### \`${c.name}\``, '')
    lines.push(`Import: \`import { ${c.name} } from '${c.importPath}'\``)
    if (c.summary) lines.push('', c.summary)
    if (c.props.length > 0) {
      lines.push('', '| Prop | Type | Default | Notes |', '| --- | --- | --- | --- |')
      for (const p of c.props) {
        const nameCell = `\`${p.name}${p.optional ? '?' : ''}\``
        const typeCell = `\`${escapeCell(p.type)}\``
        const defCell = p.default !== undefined ? `\`${escapeCell(p.default)}\`` : '—'
        lines.push(
          `| ${nameCell} | ${typeCell} | ${defCell} | ${escapeCell(p.description ?? '')} |`,
        )
      }
    }
    if (c.slots.length > 0) {
      lines.push('', `Styling slots: ${c.slots.map((s) => `\`${s.name}\``).join(', ')}`)
    }
    if (c.a11y.props.length > 0) {
      lines.push(
        '',
        `Accessibility props: ${c.a11y.props.map((p) => `\`${p}\``).join(', ')}${c.a11y.requiresLabel ? ' (`accessibilityLabel` required)' : ''}`,
      )
    }
    lines.push('')
  }

  lines.push(
    '## `@hozo/core` layout primitives',
    '',
    'Portable building blocks that lower to native elements on Web and React Native.',
    '',
    '| Primitive | Key props |',
    '| --- | --- |',
  )
  for (const c of coreComponents) {
    const propsText = c.props.map((p) => `\`${p.name}${p.optional ? '?' : ''}\``).join(', ')
    lines.push(`| \`${c.name}\` | ${propsText} |`)
  }

  lines.push(
    '',
    '## Semantic tokens (`@hozo/ui/theme.css`)',
    '',
    '### Colours',
    '',
    '| Token | Group | Light | Dark | CSS variable |',
    '| --- | --- | --- | --- | --- |',
  )
  for (const token of spec.tokens.colors) {
    lines.push(
      `| \`${token.name}\` | ${token.group} | \`${token.light.hex}\` | ${token.dark ? `\`${token.dark.hex}\`` : '—'} | \`${token.cssVar}\` |`,
    )
  }

  lines.push(
    '',
    '### Radii & shadows',
    '',
    '| Token | Kind | Value | CSS variable |',
    '| --- | --- | --- | --- |',
  )
  for (const r of spec.tokens.radii) {
    lines.push(`| \`${r.name}\` | radius | \`${r.px}px\` | \`${r.cssVar}\` |`)
  }
  for (const s of spec.tokens.shadows) {
    lines.push(`| \`${s.name}\` | shadow | \`${escapeCell(s.value)}\` | \`${s.cssVar}\` |`)
  }

  lines.push('', '## Supporting types', '')
  for (const t of spec.types) {
    const fields = t.fields.map((f) => `${f.name}${f.optional ? '?' : ''}: ${f.type}`).join('; ')
    lines.push(`- \`${t.name}\`: \`{ ${escapeCell(fields)} }\``)
  }
  lines.push('')

  return lines.join('\n')
}

const LIST_START =
  '<!-- Generated by scripts/ui-components.mjs from the pages. Do not edit below. -->'
const LIST_END = '<!-- End of the generated list. -->'

/** The Components overview, with its list of every page written into it. */
export function renderOverview(source) {
  const start = source.indexOf(LIST_START)
  const end = source.indexOf(LIST_END)
  if (start < 0 || end < start) throw new Error('components/index.md has lost its list markers')
  const list = COMPONENT_GROUPS.flatMap((group) => [
    `### ${group}`,
    '',
    ...pagesInGroup(group).map((page) => `- [${page.title}](./${page.slug}/): ${summaryOf(page)}`),
    '',
  ])
  return `${source.slice(0, start)}${[LIST_START, '', ...list].join('\n')}${source.slice(end)}`
}

export async function renderAllOutputs() {
  const spec = await buildUiSpec()
  return {
    spec,
    files: {
      [OUTPUTS.specJson]: serializeUiSpec(spec),
      [OUTPUTS.componentsMd]: renderComponentsMd(spec),
      [OUTPUTS.docsManual]: renderComponentsManual(spec, { frontmatter: false }),
      [OUTPUTS.landingManual]: renderComponentsManual(spec, { frontmatter: true }),
      [OUTPUTS.landingOverview]: renderOverview(
        readFileSync(OUTPUTS.landingOverview, 'utf8').replaceAll('\r\n', '\n'),
      ),
    },
  }
}

/** Backwards-compatible helper returning `packages/ui/COMPONENTS.md`. */
export async function componentList() {
  const spec = await buildUiSpec()
  return renderComponentsMd(spec)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check')
  const { spec, files } = await renderAllOutputs()
  if (check) {
    const stale = []
    for (const [file, expected] of Object.entries(files)) {
      let current = ''
      try {
        current = readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
      } catch {
        stale.push(path.relative(root, file))
        continue
      }
      if (current !== expected) stale.push(path.relative(root, file))
    }
    if (stale.length > 0) {
      console.error(
        `UI spec artifacts are out of date (${stale.join(', ')}); run pnpm build, then pnpm docs:components`,
      )
      process.exit(1)
    }
    console.log(
      `UI spec artifacts are current (${spec.components.length} components, ${spec.tokens.colors.length} color tokens)`,
    )
  } else {
    for (const [file, content] of Object.entries(files)) {
      writeFileSync(file, content)
    }
    console.log(
      `Wrote UI spec artifacts (${spec.components.length} components, ${spec.types.length} types, ${spec.tokens.colors.length} color tokens)`,
    )
  }
}

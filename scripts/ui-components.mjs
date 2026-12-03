// packages/ui/COMPONENTS.md, every component and its props in one file.
//
//   pnpm docs:components   # after a build; ui-components.test.mjs checks it
//
// For a coding agent. One that can read `node_modules` gets these props right
// by itself, and takes about twice the steps and the cost to (#2530). Read
// from the types, so it is always the installed version's.

import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const output = path.join(root, 'packages/ui/COMPONENTS.md')
// The root's TypeScript 7 has no compiler API; the site's 5 does.
const ts = createRequire(path.join(root, 'apps/landing/package.json'))('typescript')
const { SymbolFlags, TypeFlags, TypeFormatFlags } = ts

/** Props a package that is not the component's own declares, and is worth naming. */
const ALWAYS = 'onPress children value onChangeText placeholder disabled href'.split(' ')
/** Styling, test hooks and the responder system: on most components, and the same on each. */
const OMITTED = /ClassName$|^className|Style$|^style$|^testID$|Look$|^indicator$|Responder/
const CORE = ['View', 'Text', 'Pressable', 'Image', 'ScrollView']
/** What a screen says with those. They take React Native's other props as well. */
const CORE_PROPS =
  'children onPress disabled href src alt width height horizontal numberOfLines selectable role accessibilityRole accessibilityLabel accessibilityState'.split(
    ' ',
  )
const REACT_NODE = /string \| number \| bigint \| boolean \| ReactElement<.*?AwaitedReactNode>/g

const optional = (symbol) => (symbol.flags & SymbolFlags.Optional ? '?' : '')
const fileOf = (symbol) => symbol?.declarations?.[0]?.getSourceFile().fileName ?? ''

export function componentList() {
  const ui = path.join(root, 'packages/ui')
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile(path.join(ui, 'tsconfig.json'), ts.sys.readFile).config,
    ts.sys,
    ui,
  )
  const entries = [path.join(ui, 'src/index.ts'), path.join(root, 'packages/core/dist/index.d.ts')]
  const program = ts.createProgram(entries, { ...config.options, noEmit: true })
  const checker = program.getTypeChecker()
  /** The object types the props mention, by name. */
  const types = new Map()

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
    if (!name || types.has(name) || name.startsWith('__')) return
    if (!/\/packages\//.test(fileOf(symbol)) || /Props$|Look$|Classes$/.test(name)) return
    const props = type.getProperties()
    if (!props.length || props.length > 14) return
    types.set(name, '')
    const fields = props.map(
      (prop) => `${prop.name}${optional(prop)}: ${show(checker.getTypeOfSymbol(prop))}`,
    )
    types.set(name, `${name}: { ${fields.join('; ')} }`)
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

  /** A line per exported component, with the props `listed` accepts. */
  function components(entry, listed, only) {
    const lines = []
    const module = checker.getSymbolAtLocation(program.getSourceFile(entry))
    for (const exported of checker.getExportsOfModule(module)) {
      const { name } = exported
      if (only ? !only.includes(name) : !/^[A-Z]/.test(name) || name.startsWith('Hozo')) continue
      const symbol =
        exported.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported
      if (!(symbol.flags & SymbolFlags.Value)) continue
      const parameter = checker.getTypeOfSymbol(symbol).getCallSignatures()[0]?.getParameters()[0]
      const type = parameter && checker.getTypeOfSymbol(parameter)
      const props = new Map()
      for (const member of type?.isUnion() ? type.types : type ? [type] : [])
        for (const prop of member.getProperties()) {
          if (OMITTED.test(prop.name) || !listed(prop)) continue
          const text = show(checker.getTypeOfSymbol(prop))
          const seen = props.get(prop.name)
          if (!seen) props.set(prop.name, { texts: [text], optional: optional(prop) })
          else if (!seen.texts.includes(text)) seen.texts.push(text)
        }
      const required = [...props].sort((a, b) => a[1].optional.length - b[1].optional.length)
      const list = required.map(([prop, p]) => `${prop}${p.optional}: ${p.texts.join(' | ')}`)
      lines.push(list.length ? `${name}: ${list.join('; ')}` : name)
    }
    return lines.sort()
  }

  const own = /\/packages\/(ui|patterns|form|typography)\/|\/semantics\/.*breadcrumb/i
  const uiLines = components(
    entries[0],
    (prop) => own.test(fileOf(prop)) || ALWAYS.includes(prop.name),
  )
  const coreLines = components(entries[1], (prop) => CORE_PROPS.includes(prop.name), CORE)
  const tidy = (lines) =>
    lines
      .join('\n')
      .replace(REACT_NODE, 'ReactNode')
      .replaceAll('NonNullable<T>', 'T')
      .replaceAll('boolean | true', 'boolean')
      .replaceAll(' | undefined', '')
      .replaceAll('MouseEventHandler<HTMLElement>', '() => void')
      .replaceAll('(event: MouseEvent<HTMLElement, MouseEvent>) => void', '() => void')
      .replace(/\bHozo([A-Z])/g, '$1')

  return `# Components

<!-- Generated by scripts/ui-components.mjs from the types. Do not edit. -->

Every component and its props, in one file for coding agents. \`?\` marks an optional prop. Components also take \`className\` (Tailwind).

## \`@hozo/ui\`

\`\`\`ts
${tidy(uiLines)}
\`\`\`

## \`@hozo/core\`

The elements to lay a screen out with. They run on React Native too, so write these rather than HTML tags. They take React Native's other props too.

\`\`\`ts
${tidy(coreLines)}
\`\`\`

## Types

\`\`\`ts
${tidy([...types.values()].filter(Boolean))
  .split('\n')
  .sort()
  .join('\n')}
\`\`\`
`
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(output, componentList())
}

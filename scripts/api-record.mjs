// The public API of every published package, one text file each (RFC 027).
//
//   node scripts/api-record.mjs          # write docs/api/*.txt
//   node scripts/api-record.mjs --check  # verify, exit 1 on drift
//
// Needs the packages built: it reads what a consumer's TypeScript reads.
//
// The files exist to be seen in a pull request's diff. A removed name or a
// prop that became required breaks an app, and is easy to miss in a diff of
// the implementation. So a file holds names, and not full types: those change
// with every React and TypeScript update, and a file that always changes stops
// being read. A type that changes under the same name is therefore not seen
// here, and neither is layout.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
// TypeScript 7 has no compiler API to ask. 6 is installed beside it for this.
import ts from 'typescript-6'

import { metadataFor, PACKAGE_NAMES, packageNameFor, stabilityFor } from './package-metadata.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIRECTORY = 'docs/api'
const PLATFORMS = ['web', 'native']

/** The file TypeScript reads for an `exports` target on one platform. */
export function typesTarget(target, platform) {
  // Only what a build writes has declarations. A `loader.js` or `preset.js` at
  // a package's root is the source, and TypeScript reads it as it is.
  if (typeof target === 'string') {
    return target.startsWith('./dist/') ? target.replace(/\.js$/, '.d.ts') : target
  }
  if (!target) return undefined
  for (const [condition, inner] of Object.entries(target)) {
    if (condition === 'react-native' && platform !== 'native') continue
    if (!['react-native', 'types', 'import', 'default'].includes(condition)) continue
    const found = typesTarget(inner, platform)
    if (found) return found
  }
  return undefined
}

/** Compiled output imports `generated/*`; styles and data have no names. */
const isPublic = (subpath) =>
  !subpath.startsWith('./generated/') &&
  !subpath.includes('*') &&
  !/\.(json|css|cjs)$/.test(subpath)

/** `HozoChip` beside `Chip` is what the compiler emits, not what an app writes. */
export const withoutInternalNames = (names) => {
  const all = new Set(names)
  return names.filter((name) => !(name.startsWith('Hozo') && all.has(name.slice('Hozo'.length))))
}

const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

/** Which package a file belongs to, or `undefined` for one that is not ours. */
function ownerOf(file) {
  const relative = path.relative(root, file).replaceAll('\\', '/')
  return /^packages\/([^/]+)\/(?!node_modules\/)/.exec(relative)?.[1]
}

/** `{ entry: { name: string[] } }`, where the strings are member lines. */
function readPlatform(packages, platform) {
  const entries = []
  for (const dir of packages) {
    for (const [subpath, target] of Object.entries(metadataFor(dir).exports)) {
      if (!isPublic(subpath)) continue
      const relative = typesTarget(target, platform)
      const file = relative && path.join(root, 'packages', dir, relative)
      if (!file || !existsSync(file)) {
        throw new Error(
          `${packageNameFor(dir)} ${subpath}: no ${relative ?? 'target'}. Build the packages first.`,
        )
      }
      entries.push({ dir, name: packageNameFor(dir) + subpath.slice(1), file })
    }
  }

  const program = ts.createProgram(
    entries.map(({ file }) => file),
    {
      allowJs: true,
      customConditions: platform === 'native' ? ['react-native'] : [],
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      noEmit: true,
      skipLibCheck: true,
      strict: true,
      target: ts.ScriptTarget.ESNext,
      types: [],
    },
  )
  const checker = program.getTypeChecker()
  const isOurs = (symbol) =>
    symbol.declarations?.some((node) => ownerOf(node.getSourceFile().fileName)) ?? false

  /** The members Hozo declares; React's own hundreds of DOM props are not ours to keep. */
  function membersOf(type) {
    const variants = type.isUnion() ? type.types : [type]
    const seen = new Map()
    for (const variant of variants) {
      for (const property of checker.getPropertiesOfType(variant)) {
        // `hozoPanelStyle` and the like are how compiled output passes styles in.
        if (!isOurs(property) || /^(?:__|hozo[A-Z])/.test(property.name)) continue
        const entry = seen.get(property.name) ?? { count: 0, optional: false }
        entry.count += 1
        entry.optional ||= Boolean(property.flags & ts.SymbolFlags.Optional)
        seen.set(property.name, entry)
      }
    }
    return [...seen]
      .map(([name, { count, optional }]) =>
        optional || count < variants.length ? `${name}?` : name,
      )
      .sort(byCodePoint)
  }

  const modules = entries.map(({ dir, name, file }) => {
    const source = program.getSourceFile(file)
    const module = source && checker.getSymbolAtLocation(source)
    if (!module) throw new Error(`${name}: ${file} exports nothing TypeScript can see`)
    const symbols = new Map(
      checker
        .getExportsOfModule(module)
        .map((symbol) => [
          symbol.name,
          symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol,
        ]),
    )
    return { dir, name, symbols }
  })
  const recordedIn = new Map(packages.map((dir) => [dir, new Set()]))
  for (const { dir, symbols } of modules) {
    for (const symbol of symbols.values()) recordedIn.get(dir).add(symbol)
  }

  function describe(symbol, dir) {
    const owner = ownerOf(symbol.declarations?.[0]?.getSourceFile().fileName ?? '')
    // A re-export is recorded once, where it is declared. What its own package
    // does not record, because that is internal or keeps it private, is spelled
    // out here.
    if (owner !== dir && recordedIn.get(owner)?.has(symbol)) {
      return [`from ${packageNameFor(owner)}`]
    }
    if (symbol.flags & ts.SymbolFlags.Value) {
      const type = checker.getTypeOfSymbol(symbol)
      const signature = type.getCallSignatures()[0]
      if (!signature) return membersOf(type)
      const first = signature.getParameters()[0]
      return first ? membersOf(checker.getTypeOfSymbol(first)) : []
    }
    return membersOf(checker.getDeclaredTypeOfSymbol(symbol))
  }

  const record = {}
  for (const { dir, name, symbols } of modules) {
    record[name] = {}
    for (const exportName of withoutInternalNames([...symbols.keys()]).sort(byCodePoint)) {
      record[name][exportName] = describe(symbols.get(exportName), dir)
    }
  }
  return record
}

/** One package's file. A line is marked when only one platform has it. */
export function render(web, native) {
  const lines = []
  const mark = (inWeb, inNative) =>
    inWeb && inNative ? '' : inWeb ? '  (Web only)' : '  (React Native only)'
  const union = (a, b) => [...new Set([...a, ...b])].sort(byCodePoint)
  for (const entry of union(Object.keys(web), Object.keys(native))) {
    const [w, n] = [web[entry] ?? {}, native[entry] ?? {}]
    lines.push('', entry)
    for (const name of union(Object.keys(w), Object.keys(n))) {
      lines.push(`  ${name}${mark(name in w, name in n)}`)
      for (const member of union(w[name] ?? [], n[name] ?? [])) {
        // The name's own mark already says it when only one platform has the name.
        const suffix =
          name in w && name in n ? mark(w[name].includes(member), n[name].includes(member)) : ''
        lines.push(`    ${member}${suffix}`)
      }
    }
  }
  return lines.join('\n').trimStart()
}

const header = (name) =>
  `# The public API of ${name}, written by \`pnpm docs:api\`. Do not edit.\n` +
  '# Under each entry: its exported names, and the members Hozo declares on each\n' +
  "# (a function's or component's are those of its first argument). `?` is optional.\n\n"

/** `{ 'core.txt': text }` for every package that promises something. */
export function apiRecords() {
  const packages = PACKAGE_NAMES.filter((dir) => stabilityFor(dir).level !== 'internal')
  const [web, native] = PLATFORMS.map((platform) => readPlatform(packages, platform))
  const only = (record, name) =>
    Object.fromEntries(
      Object.entries(record).filter(([entry]) => entry === name || entry.startsWith(`${name}/`)),
    )
  return Object.fromEntries(
    packages.map((dir) => {
      const name = packageNameFor(dir)
      return [`${dir}.txt`, `${header(name)}${render(only(web, name), only(native, name))}\n`]
    }),
  )
}

/** What differs, each line with the entry and name it is under, for a CI log. */
export function difference(before, after) {
  const facts = (text) => {
    const found = new Set()
    let entry = ''
    let name = ''
    for (const line of text.split('\n')) {
      if (line === '' || line.startsWith('#')) continue
      if (/^\S/.test(line)) entry = line
      else if (/^ {2}\S/.test(line)) name = line.trim()
      const key = /^ {4}/.test(line)
        ? `${entry} ${name}: ${line.trim()}`
        : /^ {2}/.test(line)
          ? `${entry} ${name}`
          : line
      found.add(key)
    }
    return found
  }
  const [old, now] = [facts(before), facts(after)]
  return [
    ...[...old].filter((key) => !now.has(key)).map((key) => `- ${key}`),
    ...[...now].filter((key) => !old.has(key)).map((key) => `+ ${key}`),
  ]
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check')
  const directory = path.join(root, DIRECTORY)
  const records = apiRecords()
  mkdirSync(directory, { recursive: true })
  const problems = readdirSync(directory)
    .filter((file) => file.endsWith('.txt') && !Object.hasOwn(records, file))
    .map((file) => `${DIRECTORY}/${file} is for a package that has no record. Delete it.`)
  for (const [file, text] of Object.entries(records)) {
    const full = path.join(directory, file)
    const current = existsSync(full) ? readFileSync(full, 'utf8').replaceAll('\r\n', '\n') : ''
    if (current === text) continue
    if (!check) {
      writeFileSync(full, text)
      continue
    }
    const changes = difference(current, text)
    const shown = changes.slice(0, 20).map((line) => `    ${line}`)
    if (changes.length > shown.length) shown.push(`    … ${changes.length - shown.length} more`)
    problems.push([`${DIRECTORY}/${file}`, ...shown].join('\n'))
  }
  if (problems.length > 0) {
    console.error('The public API differs from its record:\n')
    for (const problem of problems) console.error(`  ${problem}`)
    console.error(
      '\nIf that is intended, build the packages, run `pnpm docs:api` and commit the result.\n' +
        'A name that is gone, or a member that is gone or became required, is a breaking\n' +
        'change in a stable package: see docs/rfcs/027-package-stability.md.',
    )
    process.exit(1)
  }
  console.log(
    `${check ? 'the API record is current' : 'wrote the API record'} (${Object.keys(records).length} packages)`,
  )
}

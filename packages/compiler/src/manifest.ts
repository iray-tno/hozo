// A package's manifest: facts about its components that a caller's build
// needs and cannot see, because it compiles the caller's file alone (#950).
//
// The direction is recorded on #656. A package computes these from its own
// source and ships them, the way it ships `.d.ts` files, so a caller's build
// reads them without reading the source. They change only when the package
// does, so nothing has to be invalidated -- the property Metro needs, since
// it has no way to re-transform a caller when a file the caller depends on
// changes.
//
// Layered so the requirements that will grow land at the edges: the
// summary is computed in memory (`summarizeTextForwarding`), a manifest is
// assembled in memory (`buildManifest`), and only `writeManifest` and the
// CLI touch the file system.

import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { globSync } from 'tinyglobby'
import { buildControlNames, type ControlNames, exportedNames } from './control-names.ts'
import { definitions, readFromDisk, relativeResolver } from './package-exports.ts'
import { buildPackageManifest, type PackageManifestOptions } from './package-manifest.ts'

export { buildControlNames, type ControlNames, type ControlNamesOptions } from './control-names.ts'
export type { HozoPackageManifest } from './owner-package.ts'
export { buildPackageManifest, type PackageManifestOptions } from './package-manifest.ts'
export {
  buildSurfaceContrast,
  type SurfaceContrast,
  type SurfaceContrastEntry,
  type SurfaceContrastOptions,
} from './surface-contrast.ts'

import {
  type ControlNamesModule,
  type SurfaceContrastModule,
  summarizeTextForwarding,
  type TextForwardingComponent,
  type TextForwardingModule,
  type TextForwardingSummary,
} from './index.ts'

/** Bumped when a reader could misread an older or newer manifest. Version 2
 * adds RFC 010's package channels beside `textForwarding` (#2044). */
export const MANIFEST_VERSION = 2

/** A manifest holding only `textForwarding`, as `buildManifest` and the
 * `hozo-manifest` command write it. Still read, so a package that ships one
 * keeps working. */
export const TEXT_MANIFEST_VERSION = 1

const READABLE_VERSIONS: readonly number[] = [TEXT_MANIFEST_VERSION, MANIFEST_VERSION]

/** The file a package names in `package.json`'s `hozo.manifest`. */
export const DEFAULT_MANIFEST_FILE = 'hozo.manifest.json'

/** What a component hands its children as text styles, by prop value. */
export interface TextForwardingEntry {
  props: { name: string; default?: string; values: string[] }[]
  /** One per combination of `props`; `when` holds a value for each, in order. */
  variants: { when: string[]; classes: string }[]
  /** The component prop that drives the `disabled:` classes, if any. */
  disabledProp?: string
  /**
   * Whether the host shares its pressed, hovered and focused state with a
   * Text inside it, so the `hover:`, `active:` and `focus-visible:` classes
   * reach a caller's Text too (#974). Absent means it does not.
   */
  hostStates?: true
  /**
   * Whether the component also gives its text styles to the Texts inside it
   * at run time, on React Native, with its caller's classes in them (decision
   * 013), so that a build need not copy them. `plain` is a `View` around
   * `{children}`, which can do so for classes under no variant. Absent with
   * `hostStates`, which means `all`, and for a component that does not.
   */
  publishesText?: 'plain' | 'all'
}

export interface HozoManifest {
  version: number
  /**
   * Keyed by the name a caller imports from the package's entry. A new kind
   * of fact gets a key of its own beside this one.
   */
  textForwarding: Record<string, TextForwardingEntry>
}

export interface BuildManifestOptions {
  /** The package's entry module, absolute. */
  entry: string
  /** Defaults to reading the file system; a caller can serve memory instead. */
  readSource?: (file: string) => string | undefined
  /**
   * Each file's text-forwarding summary, `undefined` for no such file, in
   * place of reading and summarising it here: a project's per-file records
   * already hold it (decision 014).
   */
  summarize?: (file: string) => TextForwardingSummary | undefined
}

function toEntry(component: TextForwardingComponent): TextForwardingEntry {
  return {
    props: component.props.map((prop) => ({
      name: prop.name,
      ...(prop.default !== undefined && prop.default !== null ? { default: prop.default } : {}),
      values: prop.values,
    })),
    variants: component.variants.map((variant) => ({
      when: variant.when,
      classes: variant.classes,
    })),
    ...(component.disabledProp ? { disabledProp: component.disabledProp } : {}),
    ...(component.hostStates ? { hostStates: true as const } : {}),
    ...(component.publishesText === 'plain' || component.publishesText === 'all'
      ? { publishesText: component.publishesText }
      : {}),
  }
}

/**
 * The manifest for the package whose entry is `options.entry`.
 *
 * Follows relative re-exports from the entry, `export * from` included, to
 * the files that define each component. A bare specifier is another
 * package's business and is left alone: that package ships its own manifest.
 */
export function buildManifest(options: BuildManifestOptions): HozoManifest {
  const read = options.readSource ?? readFromDisk
  const summarize =
    options.summarize ??
    ((file: string) => {
      const source = read(file)
      return source === undefined ? undefined : summarizeTextForwarding(source)
    })
  if (summarize(options.entry) === undefined)
    throw new Error(`hozo manifest: cannot read ${options.entry}`)
  const textForwarding: Record<string, TextForwardingEntry> = {}
  const published = definitions(options.entry, summarize, relativeResolver(summarize))
  // One component can be published twice, as `HozoButton` and as `Button`.
  for (const [as, { file, name }] of published) {
    const component = summarize(file)?.components.find((component) => component.name === name)
    if (component) textForwarding[as] = toEntry(component)
  }

  const sorted: Record<string, TextForwardingEntry> = {}
  for (const [name, entry] of Object.entries(textForwarding).sort(([a], [b]) => (a < b ? -1 : 1))) {
    sorted[name] = entry
  }
  return { version: TEXT_MANIFEST_VERSION, textForwarding: sorted }
}

/**
 * A manifest's text forwarding in the shape `Compiler.setTextForwarding`
 * takes, for the components callers import from `module`.
 *
 * Versions 1 and 2 store `textForwarding` the same way. A manifest of any
 * other version is not read: its fields may not mean what this reader
 * thinks, and reading nothing leaves the caller compiling as it did without
 * one.
 */
export function textForwardingModule(module: string, manifest: HozoManifest): TextForwardingModule {
  if (!READABLE_VERSIONS.includes(manifest.version)) return { module, components: [] }
  return {
    module,
    components: Object.entries(manifest.textForwarding ?? {}).map(([name, entry]) => ({
      name,
      props: entry.props,
      variants: entry.variants,
      disabledProp: entry.disabledProp,
      hostStates: entry.hostStates === true,
      publishesText: entry.publishesText,
    })),
  }
}

/** The manifest as it is written: stable, so a check can compare text. */
export function serializeManifest(manifest: HozoManifest): string {
  return `${JSON.stringify(manifest, null, 2)}\n`
}

interface PackageJson {
  main?: string
  exports?: unknown
  hozo?: { manifest?: string; controlNames?: unknown }
}

function packageEntry(json: PackageJson): string | undefined {
  const dot =
    typeof json.exports === 'string'
      ? json.exports
      : json.exports && typeof json.exports === 'object'
        ? (json.exports as Record<string, unknown>)['.']
        : undefined
  if (typeof dot === 'string') return dot
  if (dot && typeof dot === 'object') {
    const conditions = dot as Record<string, unknown>
    for (const condition of ['source', 'import', 'default']) {
      if (typeof conditions[condition] === 'string') return conditions[condition] as string
    }
  }
  return json.main
}

/** What a package author states for a version 2 manifest from `hozo manifest`. */
export interface ManifestCandidateOptions {
  /** Globs, relative to the package, naming the files its candidates come from. */
  sources: readonly string[]
  /** Whether the consumer compiles those files, rather than built output. */
  compiledByConsumer: boolean
}

// Not the package's own classes, and a test can list ones no consumer uses.
const NOT_PACKAGE_SOURCE = /\.(?:test|spec|stories|bench)\.[^./]+$|\.d\.[cm]?ts$/

/**
 * The package channels a third-party package can state without Hozo's
 * style-slot catalog: candidates from the named sources, and nothing that
 * needs an audit. No owner contracts, no class joiners and no text
 * publication, so `exports` only has to name what `textForwarding` and
 * `controlNames` key on;
 * the reader uses the rest of `exports` for owner contracts alone.
 */
export function authoredPackageChannels(
  packageDir: string,
  text: HozoManifest,
  options: ManifestCandidateOptions,
  controlNames: ControlNames = {},
): PackageManifestOptions {
  if (!options.sources.length) throw new Error('hozo manifest: --sources names no files')
  const files = globSync([...options.sources], {
    cwd: packageDir,
    ignore: ['**/node_modules/**'],
    onlyFiles: true,
  })
    .filter((file) => !NOT_PACKAGE_SOURCE.test(file))
    .map((file) => file.replaceAll('\\', '/'))
    .sort()
  if (!files.length)
    throw new Error(`hozo manifest: --sources ${options.sources.join(' ')} matched no files`)
  return {
    // `Form.Field` is a member of the export `Form`.
    exports: [
      ...new Set([...Object.keys(text.textForwarding), ...Object.keys(controlNames)].map(exportOf)),
    ].map((name) => ({ name, owners: [] })),
    controlNames,
    owners: null,
    helpers: [],
    compiledByConsumer: options.compiledByConsumer,
    sources: files.map((file) => ({
      file,
      source: readFileSync(path.join(packageDir, file), 'utf8'),
    })),
  }
}

/** The export a channel's key belongs to: `Form` for `Form.Field`. */
function exportOf(key: string): string {
  return key.split('.', 1)[0]!
}

/**
 * What a package's `package.json` says of its own render props, under
 * `hozo.controlNames` (#2852). For a component whose source does not show
 * it: one published as built output, or wired through a hook.
 *
 * Checked here, in words the author can act on; the manifest reader's own
 * errors name only the kind of field that is wrong.
 */
function declaredControlNames(json: PackageJson): ControlNames {
  const declared = json.hozo?.controlNames
  if (declared === undefined) return {}
  const refuse = (at: string, expected: string): never => {
    throw new Error(`hozo manifest: package.json's ${at} must be ${expected}`)
  }
  const isObject = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value)
  if (!isObject(declared)) return refuse('hozo.controlNames', 'an object keyed by export')
  const out: ControlNames = {}
  for (const [name, entry] of Object.entries(declared)) {
    const at = `hozo.controlNames.${name}`
    // An export, or a compound component's static: `Form.Field`.
    if (!/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*$/.test(name))
      refuse(
        `the key ${JSON.stringify(name)} in hozo.controlNames`,
        'an export name, or Export.Member',
      )
    if (
      !isObject(entry) ||
      Object.keys(entry).length === 0 ||
      Object.keys(entry).some((key) => key !== 'web' && key !== 'native')
    )
      return refuse(at, 'an object with `web`, `native` or both')
    for (const [platform, props] of Object.entries(entry)) {
      if (
        !Array.isArray(props) ||
        props.length === 0 ||
        props.length > 8 ||
        new Set(props).size !== props.length ||
        !props.every((prop) => typeof prop === 'string' && prop !== '')
      )
        refuse(`${at}.${platform}`, 'one to eight different prop names')
    }
    out[name] = entry
  }
  return out
}

/** The Native half of a package's entry: `index.native.ts` beside `index.ts`. */
function nativeEntryBeside(entry: string): string | undefined {
  const { dir, name } = path.parse(entry)
  return ['.tsx', '.ts', '.jsx', '.js']
    .map((extension) => path.join(dir, `${name}.native${extension}`))
    .find((file) => existsSync(file))
}

/**
 * Refuses a declaration about a name the platform's entry does not export.
 * The consumer looks it up by the name its import uses, so a misspelt key
 * would sit in the manifest and change nothing, with no one told.
 */
function checkDeclaredExports(packageDir: string, entry: string, declared: ControlNames) {
  const entries = { web: entry, native: nativeEntryBeside(entry) ?? entry }
  const known = new Map<'web' | 'native', Set<string> | undefined>()
  for (const [name, row] of Object.entries(declared)) {
    for (const platform of ['web', 'native'] as const) {
      if (!row[platform]) continue
      if (!known.has(platform))
        known.set(platform, exportedNames(entries[platform], platform === 'native'))
      const names = known.get(platform)
      // Unknowable (a star from another package): the check would only guess.
      if (names && !names.has(exportOf(name)))
        throw new Error(
          `hozo manifest: package.json's hozo.controlNames.${name} names no export of ${path.relative(packageDir, entries[platform]).replaceAll(path.sep, '/')}`,
        )
    }
  }
}

/** Read from the source, with what `package.json` says of an export in place
 * of what was read of it. */
function authoredControlNames(
  packageDir: string,
  entry: string,
  declared: ControlNames,
): ControlNames {
  const derived = buildControlNames({
    entry,
    nativeEntry: nativeEntryBeside(entry),
    dependency: (specifier) => {
      const installed = installedManifest(packageDir, specifier)
      if (!installed) return undefined
      return Object.fromEntries(
        controlNamesModule(specifier, installed.manifest).components.map(
          ({ name, web, native }) => [
            name,
            { ...(web ? { web } : {}), ...(native ? { native } : {}) },
          ],
        ),
      )
    },
  })
  const merged = { ...derived, ...declared }
  return Object.fromEntries(
    Object.keys(merged)
      .sort()
      .map((name) => [name, merged[name]!]),
  )
}

export interface PackageManifestResult {
  file: string
  text: string
  /** False when `check` was set and the file on disk differs. */
  current: boolean
}

/**
 * Builds the manifest for the package in `packageDir` and writes it where
 * its `package.json` says, or checks that what is there is current.
 */
export function writeManifest(
  packageDir: string,
  options: {
    check?: boolean
    /**
     * The source entry, relative to `packageDir`. Needed when the package's
     * published entry is built output, which has no JSX left to read.
     */
    entry?: string
    /** Opt-in bounded RFC010 package channels; legacy callers are unchanged. */
    package?: PackageManifestOptions
    /** Version 2 from the author's own statement, as `hozo manifest --sources`. */
    candidates?: ManifestCandidateOptions
  } = {},
): PackageManifestResult {
  const json = JSON.parse(
    readFileSync(path.join(packageDir, 'package.json'), 'utf8'),
  ) as PackageJson
  const entry = options.entry ?? packageEntry(json)
  if (!entry) throw new Error(`hozo manifest: ${packageDir}/package.json names no entry`)
  const file = path.join(packageDir, json.hozo?.manifest ?? DEFAULT_MANIFEST_FILE)
  const legacy = buildManifest({ entry: path.join(packageDir, entry) })
  if (options.package && options.candidates)
    throw new Error('hozo manifest: package channels are given twice')
  const declared = declaredControlNames(json)
  // Version 1 has nowhere to put them; dropping them would read as done.
  if (Object.keys(declared).length > 0 && !options.package && !options.candidates)
    throw new Error('hozo manifest: hozo.controlNames in package.json needs --sources')
  if (options.candidates) checkDeclaredExports(packageDir, path.join(packageDir, entry), declared)
  const channels =
    options.package ??
    (options.candidates &&
      authoredPackageChannels(
        packageDir,
        legacy,
        options.candidates,
        authoredControlNames(packageDir, path.join(packageDir, entry), declared),
      ))
  const text = serializeManifest(channels ? buildPackageManifest(legacy, channels) : legacy)
  if (options.check) return { file, text, current: readFromDisk(file) === text }
  writeFileSync(file, text)
  return { file, text, current: true }
}

/**
 * The text forwarding of every direct dependency that ships a manifest,
 * read from `node_modules` the way the project resolves it.
 *
 * Read fresh, not cached: a manifest is a file inside an installed package,
 * so it changes only when the install does. `key` names what was read, for
 * a bundler whose cache has to change when it does -- Metro's, which keys a
 * transform on the file and the transformer and not on what the transformer
 * read from elsewhere.
 *
 * Only direct dependencies: a caller imports a component from a package it
 * depends on, so a manifest further down the tree is never consulted.
 */
export function dependencyTextForwarding(projectRoot: string): {
  modules: TextForwardingModule[]
  key: string
} {
  const { manifests, key } = dependencyManifests(projectRoot)
  return {
    modules: manifests.map(({ name, manifest }) => textForwardingModule(name, manifest)),
    key,
  }
}

/**
 * The control names of every direct dependency that ships a manifest
 * (#2852), read as `dependencyTextForwarding` reads text forwarding, and
 * keyed the same way: `key` covers every manifest read, so the two agree.
 */
export function dependencyControlNames(projectRoot: string): {
  modules: ControlNamesModule[]
  key: string
} {
  const { manifests, key } = dependencyManifests(projectRoot)
  return {
    modules: manifests.map(({ name, manifest }) => controlNamesModule(name, manifest)),
    key,
  }
}

/**
 * A manifest's control names in the shape `Compiler.setControlNames`
 * takes. Only version 2 has them; an entry that is not the shape this
 * reader expects is skipped rather than guessed at, which leaves its
 * callers diagnosed as they were without one.
 */
export function controlNamesModule(module: string, manifest: HozoManifest): ControlNamesModule {
  const names = (manifest as { controlNames?: unknown }).controlNames
  if (manifest.version !== MANIFEST_VERSION || !names || typeof names !== 'object')
    return { module, components: [] }
  const keys = (value: unknown) =>
    Array.isArray(value) && value.every((key) => typeof key === 'string') ? value : undefined
  const components: ControlNamesModule['components'] = []
  for (const [name, entry] of Object.entries(names)) {
    if (!entry || typeof entry !== 'object') continue
    const { web, native } = entry as { web?: unknown; native?: unknown }
    components.push({ name, web: keys(web), native: keys(native) })
  }
  return { module, components }
}

/**
 * The surface/text contrast metadata of every direct dependency that ships a
 * manifest (#2531), keyed identically to `dependencyControlNames`.
 */
export function dependencySurfaceContrast(projectRoot: string): {
  modules: SurfaceContrastModule[]
  key: string
} {
  const { manifests, key } = dependencyManifests(projectRoot)
  return {
    modules: manifests.map(({ name, manifest }) => surfaceContrastModule(name, manifest)),
    key,
  }
}

/**
 * A manifest's surface/text contrast entries in the shape
 * `Compiler.setSurfaceContrast` takes.
 */
export function surfaceContrastModule(
  module: string,
  manifest: HozoManifest,
): SurfaceContrastModule {
  const entries = (manifest as { surfaceContrast?: unknown }).surfaceContrast
  if (manifest.version !== MANIFEST_VERSION || !entries || typeof entries !== 'object')
    return { module, components: [] }
  const components: SurfaceContrastModule['components'] = []
  for (const [name, raw] of Object.entries(entries)) {
    if (!raw || typeof raw !== 'object') continue
    const entry = raw as {
      defaultBackground?: unknown
      backgroundProp?: unknown
      textToken?: unknown
      textOverrideProps?: unknown
      requiredProp?: unknown
    }
    const defaultBackground =
      typeof entry.defaultBackground === 'string' ? entry.defaultBackground : undefined
    const backgroundProp =
      typeof entry.backgroundProp === 'string' ? entry.backgroundProp : undefined
    const textToken = typeof entry.textToken === 'string' ? entry.textToken : undefined
    const textOverrideProps =
      Array.isArray(entry.textOverrideProps) &&
      entry.textOverrideProps.every((p) => typeof p === 'string')
        ? entry.textOverrideProps
        : undefined
    const requiredProp = typeof entry.requiredProp === 'string' ? entry.requiredProp : undefined
    if (defaultBackground || textToken) {
      components.push({
        name,
        ...(defaultBackground ? { defaultBackground } : {}),
        ...(backgroundProp ? { backgroundProp } : {}),
        ...(textToken ? { textToken } : {}),
        ...(textOverrideProps ? { textOverrideProps } : {}),
        ...(requiredProp ? { requiredProp } : {}),
      })
    }
  }
  return { module, components }
}

function dependencyManifests(projectRoot: string): {
  manifests: { name: string; manifest: HozoManifest }[]
  key: string
} {
  const manifests: { name: string; manifest: HozoManifest }[] = []
  const hash = createHash('sha256')
  let json: { dependencies?: object; devDependencies?: object; peerDependencies?: object }
  try {
    json = JSON.parse(readFileSync(path.join(projectRoot, 'package.json'), 'utf8'))
  } catch {
    return { manifests, key: '' }
  }
  const names = [
    ...new Set([
      ...Object.keys(json.dependencies ?? {}),
      ...Object.keys(json.devDependencies ?? {}),
      ...Object.keys(json.peerDependencies ?? {}),
    ]),
  ].sort()
  for (const name of names) {
    const installed = installedManifest(projectRoot, name)
    if (!installed) continue
    const { text, manifest } = installed
    hash.update(`${name}\u0000${text}\u0000`)
    manifests.push({ name, manifest })
  }
  return { manifests, key: manifests.length > 0 ? hash.digest('hex') : '' }
}

/**
 * The manifest `name` ships, as installed for `from`. Undefined for a
 * package with none, and for a broken one: that is the package's bug, and
 * reading nothing leaves its callers compiling as they did without it.
 */
function installedManifest(
  from: string,
  name: string,
): { text: string; manifest: HozoManifest } | undefined {
  const dir = installedPackage(from, name)
  if (!dir) return undefined
  try {
    const pkg = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8')) as PackageJson
    if (!pkg.hozo?.manifest) return undefined
    const text = readFromDisk(path.join(dir, pkg.hozo.manifest))
    return text === undefined ? undefined : { text, manifest: JSON.parse(text) }
  } catch {
    return undefined
  }
}

/** Node's lookup: `node_modules/<name>` here or in any directory above. */
function installedPackage(from: string, name: string): string | undefined {
  let dir = path.resolve(from)
  while (true) {
    const candidate = path.join(dir, 'node_modules', name)
    if (existsSync(path.join(candidate, 'package.json'))) return candidate
    const up = path.dirname(dir)
    if (up === dir) return undefined
    dir = up
  }
}

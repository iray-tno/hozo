// The package channels of a manifest: v2's top-level fields, the v1
// envelope's experimental `package` field, or the internal shadow form.
// Reading a channel is not trusted primitive lowering; nothing in the
// compiler lowers from `exports[].primitive` yet (#2044).
import type { HozoManifest, TextForwardingEntry } from './manifest.ts'
import { type OwnerContractShadow, parseOwnerContractShadow } from './owner-contract.ts'
import { MAX_KEY_SEGMENTS } from './package-exports.ts'

export const OWNER_PACKAGE_SCHEMA = 'rfc010-package-shadow-0'
/** RFC 010 §4.1's manifest version that carries the package channels. */
export const PACKAGE_MANIFEST_VERSION = 2
/**
 * Maximum UTF-8 byte size for a single `hozo.manifest.json` file.
 * Shared across disk reads, shadow parsing, and bundler input re-hashing so
 * larger component packages (like `@hozo/ui`) cannot hit inconsistent caps.
 */
export const OWNER_MANIFEST_MAX_BYTES = 262_144
export interface PackageExport {
  name: string
  owners: string[]
  /** The compiler primitive a trusted import of this export lowers to. */
  primitive?: string
}
/** An export that renders its string children inside a `View`, and whether
 * its pressable shares its state with a Text inside it (`PATTERN_HOSTS`). */
export interface TextPublication {
  name: string
  sharesState: boolean
}
/**
 * Per export, the props of its render prop's argument that name the control
 * it draws, by platform (#2852). `Field`: `{ web: ['id'], native:
 * ['accessibilityLabel', 'accessibilityLabelledBy'] }`. A caller's compile
 * reads it to tell a control wired to the field's label from one that is not.
 */
export type ControlNames = Record<string, { web?: string[]; native?: string[] }>
/**
 * Per export, conservative surface/text contrast facts derived from source
 * (#2531): either a self-painted surface's default background token (e.g.
 * `Dialog` -> `hozo-surface`) or a transparent-surface component's themed text
 * token (e.g. `Switch`, `Field` -> `hozo-text`).
 */
export interface SurfaceContrastEntry {
  defaultBackground?: string
  backgroundProp?: string
  textToken?: string
  textOverrideProps?: string[]
  requiredProp?: string
}
export type SurfaceContrast = Record<string, SurfaceContrastEntry>
export interface OwnerPackageShadow {
  schema: typeof OWNER_PACKAGE_SCHEMA
  owners: OwnerContractShadow | null
  exports: PackageExport[]
  textPublish: TextPublication[]
  candidates: string[]
  helpers: string[]
  compiledByConsumer: boolean
  /** Kept readable by the existing v1 converter, not a text-erasure proof. */
  textForwarding: HozoManifest
  /** Empty when the manifest has none. */
  controlNames: ControlNames
  /** Empty when the manifest has none. */
  surfaceContrast?: SurfaceContrast
}
/** Manifest v2: the package channels at the top level, beside the text
 * forwarding that v1 readers know, stored once.
 */
export interface HozoPackageManifest extends HozoManifest {
  version: typeof PACKAGE_MANIFEST_VERSION
  exports: PackageExport[]
  owners: OwnerContractShadow | null
  textPublish: TextPublication[]
  candidates: string[]
  helpers: string[]
  compiledByConsumer: boolean
  /** Absent when no export names its render prop's control. */
  controlNames?: ControlNames
  /** Absent when no export carries derived surface/text contrast facts. */
  surfaceContrast?: SurfaceContrast
}
const V2_FIELDS = [
  'version',
  'exports',
  'owners',
  'textPublish',
  'textForwarding',
  'candidates',
  'helpers',
  'compiledByConsumer',
]
/**
 * How many exports one package may publish. `@hozo/ui` names each component
 * twice, `Button` and `HozoButton`, and had 126 of the 128 this allowed
 * before (#2928). A bound at all is so a manifest from `node_modules` cannot
 * make a build do unbounded work; the file's own 64 KiB is the tighter one.
 */
export const MAX_EXPORTS = 256

/**
 * How many different class names one package may list. `@hozo/ui` had 507 of
 * the 512 this allowed before (#3090), up from 366 in 0.11.0. Beside the rest
 * of its manifest, the 64 KiB have room for about 990 names like its own.
 */
export const MAX_CANDIDATES = 1024

function fail(at: string): never {
  throw new Error(`Invalid owner package: ${at}`)
}
function object(
  value: unknown,
  required: string[],
  optional: string[] = [],
): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('object')
  const row = value as Record<string, unknown>
  if (
    !required.every((key) => Object.hasOwn(row, key)) ||
    Object.keys(row).some((key) => ![...required, ...optional].includes(key))
  )
    fail('fields')
  return row
}
function list(value: unknown, max: number): unknown[] {
  if (!Array.isArray(value) || value.length > max) fail('list budget')
  return value
}
function string(value: unknown, max = 512): string {
  if (typeof value !== 'string' || value.length > max || value.includes('\0')) fail('string')
  return value
}
function name(value: unknown): string {
  const text = string(value, 80)
  if (
    !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(text) ||
    ['__proto__', 'constructor', 'prototype'].includes(text)
  )
    fail('identifier')
  return text
}
function unique(values: string[]) {
  if (new Set(values).size !== values.length) fail('duplicate')
  return values
}
/** An export, or a member of one: `Form.Field` or `UI.Button`. */
function isExportPath(key: string, exported: Set<string>): boolean {
  const path = key.split('.').map(name)
  return path.length <= MAX_KEY_SEGMENTS && exported.has(path[0]!)
}
const PLATFORMS = ['web', 'native'] as const
function controlNames(input: unknown, exported: Set<string>): ControlNames {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('control names')
  const entries = Object.entries(input as Record<string, unknown>)
  if (entries.length > 128) fail('list budget')
  return Object.fromEntries(
    entries.map(([key, value]) => {
      if (!isExportPath(key, exported)) fail('control name export')
      const row = object(value, [], [...PLATFORMS])
      const out: { web?: string[]; native?: string[] } = {}
      for (const platform of PLATFORMS) {
        if (!Object.hasOwn(row, platform)) continue
        const keys = unique(list(row[platform], 8).map((value) => string(value, 80)))
        if (keys.length === 0) fail('control name keys')
        out[platform] = keys
      }
      if (Object.keys(out).length === 0) fail('control name platforms')
      return [key, out]
    }),
  )
}
function surfaceContrast(input: unknown, exported: Set<string>): SurfaceContrast {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('surface contrast')
  const entries = Object.entries(input as Record<string, unknown>)
  if (entries.length > 256) fail('list budget')
  return Object.fromEntries(
    entries.map(([key, value]) => {
      if (!isExportPath(key, exported)) fail('surface contrast export')
      const row = object(
        value,
        [],
        ['defaultBackground', 'backgroundProp', 'textToken', 'textOverrideProps', 'requiredProp'],
      )
      const out: SurfaceContrastEntry = {}
      if (Object.hasOwn(row, 'defaultBackground'))
        out.defaultBackground = string(row.defaultBackground, 80)
      if (Object.hasOwn(row, 'backgroundProp')) out.backgroundProp = name(row.backgroundProp)
      if (Object.hasOwn(row, 'textToken')) out.textToken = string(row.textToken, 80)
      if (Object.hasOwn(row, 'textOverrideProps')) {
        const props = unique(list(row.textOverrideProps, 8).map(name))
        if (props.length > 0) out.textOverrideProps = props
      }
      if (Object.hasOwn(row, 'requiredProp')) out.requiredProp = name(row.requiredProp)
      if (!out.defaultBackground && !out.textToken) fail('surface contrast entry')
      return [key, out]
    }),
  )
}
function forwarding(input: unknown, exported: Set<string>): HozoManifest {
  const root = object(input, ['version', 'textForwarding'])
  if (root.version !== 1 && root.version !== PACKAGE_MANIFEST_VERSION) fail('legacy version')
  const entries = root.textForwarding
  if (
    !entries ||
    typeof entries !== 'object' ||
    Array.isArray(entries) ||
    Object.keys(entries).length > 128
  )
    fail('text entries')
  const pairs = Object.entries(entries).map(([key, value]): [string, TextForwardingEntry] => {
    if (!isExportPath(key, exported)) fail('text export')
    const entry = object(
      value,
      ['props', 'variants'],
      ['disabledProp', 'hostStates', 'publishesText'],
    )
    const props = list(entry.props, 8).map((value) => {
      const prop = object(value, ['name', 'values'], ['default'])
      const values = unique(list(prop.values, 32).map((value) => string(value, 80)))
      if (!values.length) fail('prop values')
      const fallback = Object.hasOwn(prop, 'default') ? string(prop.default, 80) : undefined
      if (fallback !== undefined && !values.includes(fallback)) fail('prop default')
      return {
        name: name(prop.name),
        values,
        ...(fallback === undefined ? {} : { default: fallback }),
      }
    })
    unique(props.map((prop) => prop.name))
    const variants = list(entry.variants, 128).map((value) => {
      const variant = object(value, ['when', 'classes'])
      const when = list(variant.when, 8).map((value) => string(value, 80))
      if (
        when.length !== props.length ||
        when.some((value, i) => !props[i]!.values.includes(value))
      )
        fail('variant condition')
      return { when, classes: string(variant.classes, 4096) }
    })
    unique(variants.map((variant) => JSON.stringify(variant.when)))
    if (Object.hasOwn(entry, 'hostStates') && entry.hostStates !== true) fail('host states')
    const publishesText = entry.publishesText
    if (publishesText !== undefined && publishesText !== 'plain' && publishesText !== 'all')
      fail('text publication')
    return [
      key,
      {
        props,
        variants,
        ...(Object.hasOwn(entry, 'disabledProp') ? { disabledProp: name(entry.disabledProp) } : {}),
        ...(entry.hostStates === true ? { hostStates: true as const } : {}),
        ...(publishesText === undefined ? {} : { publishesText }),
      },
    ]
  })
  return { version: root.version as number, textForwarding: Object.fromEntries(pairs) }
}

/** @internal Bounded data only. Missing channels are errors, not empty facts.
 * Export ownership never authorizes rewriting a custom component as a builtin.
 */
export function parseOwnerPackageShadow(text: string): OwnerPackageShadow {
  if (typeof text !== 'string' || Buffer.byteLength(text, 'utf8') > OWNER_MANIFEST_MAX_BYTES)
    fail('size')
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    fail('JSON')
  }
  // Every transport form uses the same channel validator. In particular the
  // envelope cannot hide a second, contradictory copy of the text summary.
  if (
    parsed &&
    typeof parsed === 'object' &&
    (parsed as { version?: unknown }).version === PACKAGE_MANIFEST_VERSION
  ) {
    const { version, textForwarding, ...channels } = object(parsed, V2_FIELDS, [
      'controlNames',
      'surfaceContrast',
    ])
    parsed = {
      schema: OWNER_PACKAGE_SCHEMA,
      ...channels,
      textForwarding: { version, textForwarding },
    }
  } else if (parsed && typeof parsed === 'object' && Object.hasOwn(parsed, 'package')) {
    const envelope = object(parsed, ['version', 'textForwarding', 'package'])
    const channels = object(envelope.package, [
      'schema',
      'owners',
      'exports',
      'candidates',
      'helpers',
      'compiledByConsumer',
    ])
    parsed = {
      ...channels,
      textForwarding: { version: envelope.version, textForwarding: envelope.textForwarding },
    }
  }
  const root = object(
    parsed,
    [
      'schema',
      'owners',
      'exports',
      'candidates',
      'helpers',
      'compiledByConsumer',
      'textForwarding',
    ],
    ['textPublish', 'controlNames', 'surfaceContrast'],
  )
  if (root.schema !== OWNER_PACKAGE_SCHEMA) fail('schema')
  const owners = root.owners === null ? null : parseOwnerContractShadow(JSON.stringify(root.owners))
  const declared = new Set(owners?.contracts.map((contract) => contract.owner) ?? [])
  const exports = list(root.exports, MAX_EXPORTS).map((value): PackageExport => {
    const row = object(value, ['name', 'owners'], ['primitive'])
    const refs = unique(list(row.owners, 32).map((value) => string(value, 161)))
    if (!refs.every((ref) => declared.has(ref))) fail('owner reference')
    return {
      name: name(row.name),
      owners: refs,
      ...(Object.hasOwn(row, 'primitive') ? { primitive: name(row.primitive) } : {}),
    }
  })
  const exported = new Set(unique(exports.map((entry) => entry.name)))
  const textPublish = list(root.textPublish ?? [], MAX_EXPORTS).map((value) => {
    const row = object(value, ['name', 'sharesState'])
    if (!exported.has(name(row.name))) fail('text publication export')
    if (typeof row.sharesState !== 'boolean') fail('text publication state')
    return { name: row.name as string, sharesState: row.sharesState }
  })
  unique(textPublish.map((row) => row.name))
  const referenced = new Set(exports.flatMap((entry) => entry.owners))
  if ([...declared].some((owner) => !referenced.has(owner))) fail('unpublished owner')
  const candidates = unique(
    list(root.candidates, MAX_CANDIDATES).map((value) => {
      const token = string(value)
      if (!token || /\s/.test(token)) fail('candidate token')
      return token
    }),
  )
  const helpers = unique(list(root.helpers, 64).map(name))
  if (!helpers.every((helper) => exported.has(helper))) fail('helper export')
  if (typeof root.compiledByConsumer !== 'boolean') fail('source policy')
  return {
    schema: OWNER_PACKAGE_SCHEMA,
    owners,
    exports,
    textPublish,
    candidates,
    helpers,
    compiledByConsumer: root.compiledByConsumer,
    textForwarding: forwarding(root.textForwarding, exported),
    controlNames: controlNames(root.controlNames ?? {}, exported),
    ...(Object.hasOwn(root, 'surfaceContrast')
      ? { surfaceContrast: surfaceContrast(root.surfaceContrast, exported) }
      : {}),
  }
}

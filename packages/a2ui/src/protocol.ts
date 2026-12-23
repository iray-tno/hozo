import { z } from '#zod'
import {
  type A2uiFunctions,
  a2uiFunctions,
  FunctionCallSchema,
  INDEX_FUNCTION,
} from './functions.ts'

export const SUPPORTED_PROTOCOL_VERSIONS = ['1.0', 'v0.9.1', 'v0.9'] as const
export type ProtocolVersion = (typeof SUPPORTED_PROTOCOL_VERSIONS)[number]

const ProtocolVersionSchema = z.enum(SUPPORTED_PROTOCOL_VERSIONS)

/**
 * A2UI data binding: v1.0 uses `@path`, while v0.9 / v0.9.1 use `path`.
 * Strict object validation rejects arbitrary extra keys on bindings.
 */
export const DataBindingSchema = z.union([
  z.object({ '@path': z.string().min(1) }).strict(),
  z.object({ path: z.string().min(1) }).strict(),
])

export type DataBinding = z.infer<typeof DataBindingSchema>

export function isDataBinding(value: unknown): value is DataBinding {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const keys = Object.keys(value)
  if (keys.length !== 1) return false
  const key = keys[0]
  if (key !== '@path' && key !== 'path') return false
  return typeof (value as Record<string, unknown>)[key] === 'string'
}

export function bindingPath(binding: DataBinding): string {
  return '@path' in binding ? binding['@path'] : binding.path
}

export const DynamicStringSchema = z.union([z.string(), DataBindingSchema, FunctionCallSchema])
export type DynamicString = z.infer<typeof DynamicStringSchema>

export const DynamicBooleanSchema = z.union([z.boolean(), DataBindingSchema, FunctionCallSchema])
export type DynamicBoolean = z.infer<typeof DynamicBooleanSchema>

export const DynamicNumberSchema = z.union([z.number(), DataBindingSchema, FunctionCallSchema])
export type DynamicNumber = z.infer<typeof DynamicNumberSchema>

export const DynamicValueSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    DataBindingSchema,
    FunctionCallSchema,
    z.array(DynamicValueSchema),
    // A key starting with `@` is a directive, never data.
    z.record(z.string().regex(/^[^@]/), DynamicValueSchema),
  ]),
)

export const ComponentIdSchema = z.string().min(1)

export const TemplateChildListSchema = z
  .object({
    componentId: ComponentIdSchema,
    path: z.string().min(1),
  })
  .strict()

export const ChildListSchema = z.union([z.array(ComponentIdSchema), TemplateChildListSchema])
export type ChildList = z.infer<typeof ChildListSchema>

export const AccessibilityAttributesSchema = z
  .object({
    label: DynamicStringSchema.optional(),
    description: DynamicStringSchema.optional(),
    live: z.enum(['off', 'polite', 'assertive']).optional(),
    hidden: DynamicBooleanSchema.optional(),
  })
  .strict()

export type AccessibilityAttributes = z.infer<typeof AccessibilityAttributesSchema>

export interface ResolvedAccessibility {
  label?: string
  description?: string
  live?: 'off' | 'polite' | 'assertive'
  hidden?: boolean
}

export const CheckRuleSchema = z
  .object({
    condition: DynamicBooleanSchema,
    /** Optional in v1.0. Without one, the failed condition supplies the message. */
    message: DynamicStringSchema.optional(),
  })
  .strict()

export type CheckRule = z.infer<typeof CheckRuleSchema>

export const ChecksSchema = z.array(CheckRuleSchema)

/** The field that holds a component's checks: v1.0's name, then v0.9's. */
const CHECKS_KEYS = ['@checks', 'checks'] as const

export function componentChecks(
  props: Readonly<Record<string, unknown>>,
): readonly CheckRule[] | undefined {
  return (props['@checks'] ?? props.checks) as readonly CheckRule[] | undefined
}

/**
 * v0.9 writes a function call as `{ call, args, returnType }`. An object without
 * `args` is left alone: every function here takes arguments, and a table row may
 * have a column named `call`.
 */
function upgradeFunctionCalls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(upgradeFunctionCalls)
  if (typeof value !== 'object' || value === null) return value
  const record = value as Record<string, unknown>
  const isCall =
    typeof record.call === 'string' &&
    typeof record.args === 'object' &&
    record.args !== null &&
    Object.keys(record).every((key) => key === 'call' || key === 'args' || key === 'returnType')
  if (isCall) return { '@call': record.call, args: upgradeFunctionCalls(record.args) }
  return Object.fromEntries(
    Object.entries(record).map(([key, item]) => [key, upgradeFunctionCalls(item)]),
  )
}

/**
 * Rewrites a component's props into the one form the schemas and the engine
 * read. A catalog's schema decides which name its checks have, so a custom
 * catalog written with either name takes messages written with the other.
 */
export function normalizeComponentProps(
  props: Record<string, unknown>,
  version: ProtocolVersion,
  schema: z.ZodObject<z.ZodRawShape>,
): Record<string, unknown> {
  const next =
    version === '1.0' ? { ...props } : (upgradeFunctionCalls(props) as Record<string, unknown>)
  const declared = CHECKS_KEYS.find((key) => key in schema.shape)
  const written = CHECKS_KEYS.filter((key) => key in next)
  if (declared && written.length === 1 && written[0] && written[0] !== declared) {
    next[declared] = next[written[0]]
    delete next[written[0]]
  }
  return next
}

export const ActionSchema = z.union([
  z
    .object({
      event: z
        .object({
          name: z.string().min(1),
          userMessage: DynamicStringSchema.optional(),
          context: z.record(z.string(), DynamicValueSchema).optional(),
        })
        .strict(),
    })
    .strict(),
  /** Runs a function of the catalog here, and sends the agent nothing. */
  z.object({ functionCall: FunctionCallSchema }).strict(),
])

export type A2uiAction = z.infer<typeof ActionSchema>

/**
 * Raw component envelope as it arrives on the wire. Component-specific props
 * are validated separately against each catalog entry's strict Zod schema so
 * unknown props (such as raw `className` or `style`) are rejected cleanly.
 *
 * The bare names are v0.9's, which early v1.0 drafts also used.
 */
export const RawComponentSchema = z
  .object({
    id: ComponentIdSchema,
    component: z.string().min(1),
    '@catalogId': z.string().min(1).optional(),
    '@accessibility': AccessibilityAttributesSchema.optional(),
    catalogId: z.string().min(1).optional(),
    accessibility: AccessibilityAttributesSchema.optional(),
  })
  .passthrough()

export type RawComponent = z.infer<typeof RawComponentSchema>

export const CreateSurfaceMessageSchema = z
  .object({
    version: ProtocolVersionSchema,
    createSurface: z
      .object({
        surfaceId: z.string().min(1),
        catalogId: z.string().min(1).optional(),
        sendDataModel: z.boolean().optional(),
        components: z.array(RawComponentSchema).min(1).optional(),
        dataModel: z.record(z.string(), z.unknown()).optional(),
        // Read and not used: vendor extensions in v1.0, and v0.9's brand
        // colour, which Hozo takes from the app's own theme instead.
        metadata: z
          .object({ extensions: z.record(z.string(), z.unknown()).optional() })
          .strict()
          .optional(),
        theme: z.record(z.string(), z.unknown()).optional(),
      })
      .strict(),
  })
  .strict()
  .refine((message) => message.version !== '1.0' || message.createSurface.theme === undefined, {
    path: ['createSurface', 'theme'],
    message: 'A2UI v1.0 has no "theme".',
  })

export const UpdateComponentsMessageSchema = z
  .object({
    version: ProtocolVersionSchema,
    updateComponents: z
      .object({
        surfaceId: z.string().min(1),
        components: z.array(RawComponentSchema).min(1),
      })
      .strict(),
  })
  .strict()

export const UpdateDataModelMessageSchema = z
  .object({
    version: ProtocolVersionSchema,
    updateDataModel: z
      .object({
        surfaceId: z.string().min(1),
        path: z.string().optional(),
        value: z.unknown(),
      })
      .strict(),
  })
  .strict()

export const DeleteSurfaceMessageSchema = z
  .object({
    version: ProtocolVersionSchema,
    deleteSurface: z
      .object({
        surfaceId: z.string().min(1),
      })
      .strict(),
  })
  .strict()

export const AgentToRendererMessageSchema = z.union([
  CreateSurfaceMessageSchema,
  UpdateComponentsMessageSchema,
  UpdateDataModelMessageSchema,
  DeleteSurfaceMessageSchema,
])

export type AgentToRendererMessage = z.infer<typeof AgentToRendererMessageSchema>

export interface RendererToAgentActionMessage {
  /** The version of the surface this answers. */
  version: ProtocolVersion
  action: {
    name: string
    surfaceId: string
    sourceComponentId: string
    timestamp: string
    context: Record<string, unknown>
    userMessage?: string
  }
  /** Included when `createSurface.sendDataModel` was set to `true`. */
  dataModel?: Record<string, unknown>
}

export type RendererErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNALLOWED_PARENT'
  | 'UNALLOWED_CHILD'
  | 'UNKNOWN_SURFACE'
  | 'DUPLICATE_SURFACE'
  | 'UNKNOWN_CATALOG'
  | 'UNKNOWN_COMPONENT'
  | 'CYCLE_DETECTED'
  | 'EXPRESSION_ERROR'
  | 'URL_BLOCKED'

export interface RendererToAgentErrorMessage {
  /** The version of the surface or message this answers. */
  version: ProtocolVersion
  error: {
    code: RendererErrorCode
    surfaceId: string
    path: string
    message: string
  }
}

export type RendererToAgentMessage = RendererToAgentActionMessage | RendererToAgentErrorMessage

// --- RFC 6901 JSON Pointer helpers ---

function decodeSegment(segment: string): string {
  return segment.replaceAll('~1', '/').replaceAll('~0', '~')
}

export function encodePointerSegment(segment: string): string {
  return segment.replaceAll('~', '~0').replaceAll('/', '~1')
}

export function parseJsonPointer(pointer: string): string[] {
  if (pointer === '' || pointer === '/') return []
  const normalized = pointer.startsWith('/') ? pointer.slice(1) : pointer
  return normalized.split('/').map(decodeSegment)
}

export function resolvePointerPath(pointer: string, scopePath: string): string {
  if (pointer.startsWith('/')) return pointer
  const base = scopePath === '/' || scopePath === '' ? '' : scopePath.replace(/\/$/, '')
  return `${base}/${pointer}`
}

export function getAtPointer(root: unknown, pointer: string): unknown {
  const segments = parseJsonPointer(pointer)
  let current: unknown = root
  for (const segment of segments) {
    if (Array.isArray(current)) {
      const index = Number(segment)
      if (!Number.isInteger(index) || index < 0 || index >= current.length) return undefined
      current = current[index]
    } else if (typeof current === 'object' && current !== null) {
      current = (current as Record<string, unknown>)[segment]
    } else {
      return undefined
    }
  }
  return current
}

/**
 * Returns a structurally shared copy of `root` with `value` written at `pointer`.
 * Per A2UI v1.0 `updateDataModel`, an explicit `null` value deletes the target key.
 */
export function setAtPointer(
  root: Record<string, unknown>,
  pointer: string | undefined,
  value: unknown,
): Record<string, unknown> {
  if (!pointer || pointer === '' || pointer === '/') {
    if (value === null || value === undefined) return {}
    if (typeof value === 'object' && !Array.isArray(value)) {
      return { ...(value as Record<string, unknown>) }
    }
    return root
  }

  const segments = parseJsonPointer(pointer)
  const cloneAt = (node: unknown, depth: number): unknown => {
    const key = segments[depth]
    if (key === undefined) return node
    const isLeaf = depth === segments.length - 1

    if (Array.isArray(node)) {
      const next = [...node]
      const index = Number(key)
      if (!Number.isInteger(index) || index < 0) return next
      if (isLeaf) {
        if (value === null) next.splice(index, 1)
        else next[index] = value
      } else {
        next[index] = cloneAt(next[index], depth + 1)
      }
      return next
    }

    const base: Record<string, unknown> =
      typeof node === 'object' && node !== null ? { ...(node as Record<string, unknown>) } : {}

    if (isLeaf) {
      if (value === null) delete base[key]
      else base[key] = value
    } else {
      base[key] = cloneAt(base[key], depth + 1)
    }
    return base
  }

  return cloneAt(root, 0) as Record<string, unknown>
}

/** Values an interactive A2UI control can write back to its bound data-model path. */
export type A2uiWritableValue = string | number | boolean | null | readonly string[]

export interface CatalogComponentSchemaEntry {
  readonly name: string
  readonly description?: string
  readonly schema: z.ZodObject<z.ZodRawShape>
  readonly allowedParents?: readonly string[]
  readonly allowedChildren?: readonly string[]
}

export interface A2uiSchemaCatalog {
  readonly id: string
  readonly description?: string
  readonly components: ReadonlyMap<string, CatalogComponentSchemaEntry>
  /** What the agent can call. Hozo's own functions when left out. */
  readonly functions?: A2uiFunctions
}

/** A catalog's own functions, with the extension's added or put in their place. */
export function extendFunctions(
  base: A2uiFunctions | undefined,
  extension: A2uiFunctions | undefined,
): { readonly functions?: A2uiFunctions } {
  if (!extension) return base ? { functions: base } : {}
  return { functions: { ...(base ?? a2uiFunctions), ...extension } }
}

/**
 * Derives a new schema-only catalog by layering custom components onto `base`.
 * Existing component names are preserved and protected unless `replace: true`.
 */
export function extendA2uiSchemaCatalog(
  base: A2uiSchemaCatalog,
  extension: {
    readonly id: string
    readonly description?: string
    readonly components?: readonly CatalogComponentSchemaEntry[]
    readonly functions?: A2uiFunctions
    readonly replace?: boolean
  },
): A2uiSchemaCatalog {
  const map = new Map<string, CatalogComponentSchemaEntry>(base.components)
  const seen = new Set<string>()
  for (const component of extension.components ?? []) {
    if (component.name === 'Surface') {
      throw new Error('Catalog cannot register the reserved component name "Surface"')
    }
    if (seen.has(component.name)) {
      throw new Error(`Duplicate A2UI catalog component "${component.name}"`)
    }
    if (map.has(component.name) && !extension.replace) {
      throw new Error(
        `A2UI catalog component "${component.name}" already exists in "${base.id}"; pass replace: true to override it`,
      )
    }
    seen.add(component.name)
    map.set(component.name, component)
  }
  return {
    id: extension.id,
    description: extension.description ?? base.description,
    components: map,
    ...extendFunctions(base.functions, extension.functions),
  }
}

const SHARED_PROTOCOL_SCHEMAS: ReadonlyArray<readonly [string, z.ZodType]> = [
  ['DataBinding', DataBindingSchema],
  ['FunctionCall', FunctionCallSchema],
  ['DynamicString', DynamicStringSchema],
  ['DynamicBoolean', DynamicBooleanSchema],
  ['DynamicNumber', DynamicNumberSchema],
  ['DynamicValue', DynamicValueSchema],
  ['TemplateChildList', TemplateChildListSchema],
  ['ChildList', ChildListSchema],
  ['AccessibilityAttributes', AccessibilityAttributesSchema],
  ['CheckRule', CheckRuleSchema],
  ['Checks', ChecksSchema],
  ['Action', ActionSchema],
]

function stripSubschemaMeta(schema: Record<string, unknown>): Record<string, unknown> {
  const { $schema: _schema, $id: _id, ...rest } = schema
  return rest
}

function collectDefRefs(node: unknown, out: Set<string>): void {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const item of node) collectDefRefs(item, out)
    return
  }
  const record = node as Record<string, unknown>
  if (typeof record.$ref === 'string' && record.$ref.startsWith('#/$defs/')) {
    out.add(record.$ref.slice('#/$defs/'.length))
  }
  for (const value of Object.values(record)) collectDefRefs(value, out)
}

function rewriteDefRefs(node: unknown, renames: ReadonlyMap<string, string>): unknown {
  if (!node || typeof node !== 'object') return node
  if (Array.isArray(node)) return node.map((item) => rewriteDefRefs(item, renames))
  const record = node as Record<string, unknown>
  const next: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(record)) {
    if (key === '$ref' && typeof value === 'string' && value.startsWith('#/$defs/')) {
      const target = value.slice('#/$defs/'.length)
      next[key] = `#/$defs/${renames.get(target) ?? target}`
    } else {
      next[key] = rewriteDefRefs(value, renames)
    }
  }
  return next
}

/**
 * Serializes a catalog into a compact JSON Schema 2020-12 document using Zod 4's
 * built-in multi-schema `z.toJSONSchema()` registry so shared protocol types
 * (`DynamicString`, `DataBinding`, `Checks`, `@accessibility`, etc.) are emitted
 * once under `$defs` and referenced via `$ref` instead of duplicated per prop.
 */
export function exportCatalogJsonSchema(catalog: A2uiSchemaCatalog): Record<string, unknown> {
  const registry = z.registry<{ id: string }>()
  for (const [id, schema] of SHARED_PROTOCOL_SCHEMAS) {
    registry.add(schema, { id })
  }

  const componentIds = new Map<string, string>()
  for (const [name, entry] of catalog.components) {
    const existing = registry.get(entry.schema)?.id
    if (existing) {
      componentIds.set(name, existing)
    } else {
      const id = `component:${name}`
      registry.add(entry.schema, { id })
      componentIds.set(name, id)
    }
  }

  const catalogFunctions = catalog.functions ?? a2uiFunctions
  const functionIds = new Map<string, string>()
  for (const [name, fn] of Object.entries(catalogFunctions)) {
    const existing = registry.get(fn.args)?.id
    if (existing) {
      functionIds.set(name, existing)
    } else {
      const id = `fn:${name}`
      registry.add(fn.args, { id })
      functionIds.set(name, id)
    }
  }

  const exported = z.toJSONSchema(registry, {
    target: 'draft-2020-12',
    uri: (id) => `#/$defs/${id}`,
  })

  const allDefs: Record<string, Record<string, unknown>> = {}
  const hoistNestedDefs = (raw: Record<string, unknown>, ownerPrefix: string) => {
    const { $defs: nested, ...body } = stripSubschemaMeta(raw)
    if (!nested || typeof nested !== 'object' || Array.isArray(nested)) return body
    const renames = new Map<string, string>()
    for (const [defName, defSchema] of Object.entries(nested as Record<string, unknown>)) {
      if (!defSchema || typeof defSchema !== 'object' || Array.isArray(defSchema)) continue
      const targetName =
        defName in allDefs && allDefs[defName] !== defSchema ? `${ownerPrefix}_${defName}` : defName
      if (targetName !== defName) renames.set(defName, targetName)
      allDefs[targetName] = stripSubschemaMeta(defSchema as Record<string, unknown>)
    }
    return renames.size > 0 ? (rewriteDefRefs(body, renames) as Record<string, unknown>) : body
  }

  for (const [id] of SHARED_PROTOCOL_SCHEMAS) {
    const raw = exported.schemas[id] as Record<string, unknown> | undefined
    if (raw) allDefs[id] = hoistNestedDefs(raw, id)
  }

  // The schema accepts any name, so that one schema serves every catalog; an
  // agent is told the names this one has.
  const callName = (allDefs.FunctionCall?.properties as Record<string, object> | undefined)?.[
    '@call'
  ]
  if (callName)
    Object.assign(callName, { enum: [...Object.keys(catalogFunctions), INDEX_FUNCTION] })

  const components: Record<string, unknown> = {}
  const anyComponent: Array<{ $ref: string }> = []

  for (const [name, entry] of catalog.components) {
    const raw = exported.schemas[componentIds.get(name)!] as Record<string, unknown>
    const propsJson = hoistNestedDefs(raw, name)
    const properties = {
      id: { type: 'string', minLength: 1 },
      component: { const: name },
      '@catalogId': { type: 'string', minLength: 1 },
      '@accessibility': { $ref: '#/$defs/AccessibilityAttributes' },
      ...((propsJson.properties as Record<string, unknown> | undefined) ?? {}),
    }
    const required = ['id', 'component', ...((propsJson.required as string[] | undefined) ?? [])]
    components[name] = {
      type: 'object',
      ...(entry.description ? { description: entry.description } : {}),
      properties,
      required,
      additionalProperties: false,
    }
    anyComponent.push({ $ref: `#/components/${name}` })
  }

  const functions: Record<string, unknown> = {}
  for (const [name, { description, returnType }] of Object.entries(catalogFunctions)) {
    const raw = exported.schemas[functionIds.get(name)!] as Record<string, unknown>
    functions[name] = {
      type: 'object',
      description,
      returnType,
      properties: {
        '@call': { const: name },
        args: hoistNestedDefs(raw, `fn_${name}`),
      },
      required: ['@call', 'args'],
    }
  }

  // Keep only transitively referenced `$defs` so small custom catalogs stay minimal.
  const referenced = new Set<string>()
  collectDefRefs(components, referenced)
  collectDefRefs(functions, referenced)
  const queue = [...referenced]
  while (queue.length > 0) {
    const current = queue.pop()!
    const defSchema = allDefs[current]
    if (!defSchema) continue
    const nestedRefs = new Set<string>()
    collectDefRefs(defSchema, nestedRefs)
    for (const ref of nestedRefs) {
      if (!referenced.has(ref)) {
        referenced.add(ref)
        queue.push(ref)
      }
    }
  }

  const $defs: Record<string, unknown> = {}
  for (const [defName, defSchema] of Object.entries(allDefs)) {
    if (referenced.has(defName)) $defs[defName] = defSchema
  }
  $defs.anyComponent = { oneOf: anyComponent }

  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    catalogId: catalog.id,
    protocolVersion: '1.0',
    ...(catalog.description ? { description: catalog.description } : {}),
    components,
    functions,
    $defs,
  }
}

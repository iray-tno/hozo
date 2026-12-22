import type { ReactNode } from 'react'
import type { z } from 'zod'
import {
  type A2uiFunctions,
  a2uiFunctions,
  type FunctionCall,
  findFunction,
  functionCallProblems,
  INDEX_FUNCTION,
  isA2uiFunctionError,
  isFunctionCall,
  toBoolean,
} from './functions.ts'
import {
  type A2uiAction,
  type A2uiWritableValue,
  type AccessibilityAttributes,
  type AgentToRendererMessage,
  AgentToRendererMessageSchema,
  bindingPath,
  type CatalogComponentSchemaEntry,
  type CheckRule,
  type ChildList,
  componentChecks,
  type DataBinding,
  encodePointerSegment,
  extendFunctions,
  getAtPointer,
  isDataBinding,
  normalizeComponentProps,
  type ProtocolVersion,
  type RawComponent,
  type RendererErrorCode,
  type RendererToAgentActionMessage,
  type RendererToAgentErrorMessage,
  type ResolvedAccessibility,
  resolvePointerPath,
  SUPPORTED_PROTOCOL_VERSIONS,
  setAtPointer,
} from './protocol.ts'

export interface ResolvedChildRef {
  readonly id: string
  readonly scopePath: string
  readonly key: string
}

export interface A2uiPresenterProps<
  Props extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly props: Readonly<Props>
  readonly accessibility: ResolvedAccessibility
  /** Messages of any client-side `checks` currently failing for this component. */
  readonly validationErrors: readonly string[]
  readonly surfaceId: string
  readonly componentId: string
  readonly scopePath: string
  readonly renderChildren: (children: ChildList | undefined) => ReactNode
  readonly dispatch: (action: A2uiAction) => void
  /**
   * Writes what the user entered to the data the named prop is bound to.
   * False when it is bound to none, and the value has nowhere to go.
   */
  readonly write: (prop: string, value: A2uiWritableValue) => boolean
  /** The name of the component with this id on the surface, such as `Button`. */
  readonly componentName: (id: string) => string | undefined
}

export interface A2uiCatalogComponent<
  Schema extends z.ZodObject<z.ZodRawShape> = z.ZodObject<z.ZodRawShape>,
> extends CatalogComponentSchemaEntry {
  readonly schema: Schema
  readonly presenter: (args: A2uiPresenterProps<Record<string, unknown>>) => ReactNode
}

export interface A2uiCatalog {
  readonly id: string
  readonly description?: string
  readonly components: ReadonlyMap<string, A2uiCatalogComponent>
  /** What the agent can call. Hozo's own functions when left out. */
  readonly functions?: A2uiFunctions
}

export function defineA2uiComponent<Schema extends z.ZodObject<z.ZodRawShape>>(definition: {
  readonly name: string
  readonly description?: string
  readonly schema: Schema
  readonly allowedParents?: readonly string[]
  readonly allowedChildren?: readonly string[]
  readonly presenter: (args: A2uiPresenterProps<Record<string, unknown>>) => ReactNode
}): A2uiCatalogComponent<Schema> {
  return definition
}

export function defineA2uiCatalog(definition: {
  readonly id: string
  readonly description?: string
  readonly components: readonly A2uiCatalogComponent[]
  readonly functions?: A2uiFunctions
}): A2uiCatalog {
  const map = new Map<string, A2uiCatalogComponent>()
  for (const component of definition.components) {
    if (component.name === 'Surface') {
      throw new Error('Catalog cannot register the reserved component name "Surface"')
    }
    if (map.has(component.name)) {
      throw new Error(`Duplicate A2UI catalog component "${component.name}"`)
    }
    map.set(component.name, component)
  }
  return {
    id: definition.id,
    description: definition.description,
    components: map,
    ...(definition.functions ? { functions: definition.functions } : {}),
  }
}

/**
 * Derives a new runtime catalog by layering custom components onto `base`.
 * Existing component names are protected unless `replace: true` is passed.
 */
export function extendA2uiCatalog(
  base: A2uiCatalog,
  extension: {
    readonly id: string
    readonly description?: string
    readonly components?: readonly A2uiCatalogComponent[]
    readonly functions?: A2uiFunctions
    readonly replace?: boolean
  },
): A2uiCatalog {
  const map = new Map<string, A2uiCatalogComponent>(base.components)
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

export interface ValidatedComponentRecord {
  readonly id: string
  readonly component: string
  readonly catalogId: string
  readonly props: Readonly<Record<string, unknown>>
  readonly accessibility?: AccessibilityAttributes
}

export interface A2uiSurfaceSnapshot {
  readonly surfaceId: string
  readonly catalogId: string
  readonly protocolVersion: ProtocolVersion
  readonly sendDataModel: boolean
  readonly components: ReadonlyMap<string, ValidatedComponentRecord>
  readonly dataModel: Readonly<Record<string, unknown>>
}

export interface A2uiStoreOptions {
  readonly catalogs: readonly A2uiCatalog[]
  readonly onAction?: (message: RendererToAgentActionMessage) => void
  readonly onError?: (message: RendererToAgentErrorMessage) => void
  readonly now?: () => string
}

const ENVELOPE_KEYS = new Set([
  'id',
  'component',
  'catalogId',
  'accessibility',
  '@catalogId',
  '@accessibility',
  // Vendor extensions, none of which this renderer knows.
  '@metadata',
])

function stripEnvelope(raw: RawComponent): Record<string, unknown> {
  const props: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!ENVELOPE_KEYS.has(key)) props[key] = value
  }
  return props
}

/** The version a message claims, for answering one that did not parse. */
function claimedVersion(raw: unknown): ProtocolVersion | undefined {
  const version =
    typeof raw === 'object' && raw !== null ? (raw as { version?: unknown }).version : undefined
  return SUPPORTED_PROTOCOL_VERSIONS.find((known) => known === version)
}

/** The position of the template item that `scopePath` is inside, if it is in one. */
function templateIndex(scopePath: string): number | undefined {
  const last = scopePath.slice(scopePath.lastIndexOf('/') + 1)
  return /^\d+$/.test(last) ? Number(last) : undefined
}

function failureMessage(
  condition: unknown,
  result: unknown,
  functionsFor: (catalogId: string | undefined) => A2uiFunctions | undefined,
): string {
  if (typeof result === 'object' && result !== null && 'message' in result) {
    if (typeof result.message === 'string' && result.message) return result.message
  }
  const known = isFunctionCall(condition)
    ? findFunction(functionsFor(condition.catalogId) ?? {}, condition['@call'])
    : undefined
  return known?.failureMessage ?? 'Enter a valid value.'
}

/** Points at the name the agent wrote, not the one it was rewritten to. */
function issuePointer(basePath: string, raw: RawComponent, path: readonly PropertyKey[]): string {
  const [first, ...rest] = path
  const written = first === '@checks' && !('@checks' in raw) ? 'checks' : first
  return [basePath, ...[written, ...rest].map((part) => encodePointerSegment(String(part)))].join(
    '/',
  )
}

function extractChildIds(props: Readonly<Record<string, unknown>>): string[] {
  const ids: string[] = []
  const children = props.children
  if (Array.isArray(children)) {
    for (const item of children) {
      if (typeof item === 'string') ids.push(item)
    }
  } else if (typeof children === 'object' && children !== null && 'componentId' in children) {
    const id = (children as { componentId?: unknown }).componentId
    if (typeof id === 'string') ids.push(id)
  }
  for (const singleKey of ['child', 'content', 'trigger'] as const) {
    const ref = props[singleKey]
    if (typeof ref === 'string') ids.push(ref)
  }
  for (const listKey of ['tabs', 'items'] as const) {
    const entries = props[listKey]
    if (!Array.isArray(entries)) continue
    for (const entry of entries) {
      if (typeof entry === 'object' && entry !== null && 'child' in entry) {
        const childId = (entry as { child?: unknown }).child
        if (typeof childId === 'string') ids.push(childId)
      }
    }
  }
  return ids
}

export interface A2uiStore {
  readonly catalogs: ReadonlyMap<string, A2uiCatalog>
  processMessages(messages: readonly unknown[]): RendererToAgentErrorMessage[]
  processMessage(raw: unknown): RendererToAgentErrorMessage[]
  getSurface(surfaceId: string): A2uiSurfaceSnapshot | undefined
  getSurfaceIds(): readonly string[]
  getCatalog(catalogId: string): A2uiCatalog | undefined
  resolveDynamicValue(surface: A2uiSurfaceSnapshot, value: unknown, scopePath: string): unknown
  resolveProps(
    surface: A2uiSurfaceSnapshot,
    record: ValidatedComponentRecord,
    scopePath: string,
  ): Record<string, unknown>
  resolveAccessibility(
    surface: A2uiSurfaceSnapshot,
    accessibility: AccessibilityAttributes | undefined,
    scopePath: string,
  ): ResolvedAccessibility
  resolveChildren(
    surface: A2uiSurfaceSnapshot,
    children: ChildList | undefined,
    scopePath: string,
  ): readonly ResolvedChildRef[]
  evaluateChecks(
    surface: A2uiSurfaceSnapshot,
    checks: readonly CheckRule[] | undefined,
    scopePath: string,
  ): readonly string[]
  validateSurface(surfaceId: string, rootId?: string): Readonly<Record<string, readonly string[]>>
  dispatchAction(
    surfaceId: string,
    sourceComponentId: string,
    action: A2uiAction,
    scopePath: string,
  ): RendererToAgentActionMessage | undefined
  /** Local only: the agent sees it in the next action whose context reads the same path. */
  writeValue(
    surfaceId: string,
    binding: DataBinding,
    scopePath: string,
    value: A2uiWritableValue,
  ): void
  reportError(
    code: RendererErrorCode,
    surfaceId: string,
    path: string,
    message: string,
    /** Used when the surface does not exist; otherwise the surface's own version is. */
    version?: ProtocolVersion,
  ): RendererToAgentErrorMessage
  subscribe(listener: () => void): () => void
}

export function createA2uiStore(options: A2uiStoreOptions): A2uiStore {
  const catalogs = new Map<string, A2uiCatalog>()
  for (const catalog of options.catalogs) catalogs.set(catalog.id, catalog)

  const surfaces = new Map<string, A2uiSurfaceSnapshot>()
  const listeners = new Set<() => void>()
  const now = options.now ?? (() => new Date().toISOString())

  const notify = () => {
    for (const listener of listeners) listener()
  }

  const functionsOf = (catalogId: string): A2uiFunctions | undefined => {
    const catalog = catalogs.get(catalogId)
    return catalog && (catalog.functions ?? a2uiFunctions)
  }

  const reportError = (
    code: RendererErrorCode,
    surfaceId: string,
    path: string,
    message: string,
    version?: ProtocolVersion,
  ): RendererToAgentErrorMessage => {
    const payload: RendererToAgentErrorMessage = {
      version: surfaces.get(surfaceId)?.protocolVersion ?? version ?? '1.0',
      error: { code, surfaceId, path, message },
    }
    options.onError?.(payload)
    return payload
  }

  const validateComponentBatch = (
    surfaceId: string,
    defaultCatalogId: string,
    version: ProtocolVersion,
    existing: ReadonlyMap<string, ValidatedComponentRecord>,
    rawComponents: readonly RawComponent[],
  ): { nextMap?: Map<string, ValidatedComponentRecord>; errors: RendererToAgentErrorMessage[] } => {
    const errors: RendererToAgentErrorMessage[] = []
    const staged = new Map<string, ValidatedComponentRecord>(existing)

    for (let index = 0; index < rawComponents.length; index++) {
      const raw = rawComponents[index]
      if (!raw) continue
      const basePath = `/components/${index}`
      if (raw.component === 'Surface') {
        errors.push(
          reportError(
            'VALIDATION_FAILED',
            surfaceId,
            `${basePath}/component`,
            'Component type "Surface" is reserved by the A2UI protocol.',
          ),
        )
        continue
      }

      const repeated = (['catalogId', 'accessibility', 'checks'] as const).find(
        (key) => raw[key] !== undefined && raw[`@${key}`] !== undefined,
      )
      if (repeated) {
        errors.push(
          reportError(
            'VALIDATION_FAILED',
            surfaceId,
            `${basePath}/${repeated}`,
            `Use "@${repeated}" alone, without "${repeated}".`,
          ),
        )
        continue
      }

      const targetCatalogId = raw['@catalogId'] ?? raw.catalogId ?? defaultCatalogId
      const catalog = catalogs.get(targetCatalogId)
      if (!catalog) {
        errors.push(
          reportError(
            'UNKNOWN_CATALOG',
            surfaceId,
            `${basePath}/catalogId`,
            `Catalog "${targetCatalogId}" is not registered.`,
          ),
        )
        continue
      }

      const entry = catalog.components.get(raw.component)
      if (!entry) {
        errors.push(
          reportError(
            'UNKNOWN_COMPONENT',
            surfaceId,
            `${basePath}/component`,
            `Component "${raw.component}" is not registered in catalog "${targetCatalogId}".`,
          ),
        )
        continue
      }

      const parsed = entry.schema.safeParse(
        normalizeComponentProps(stripEnvelope(raw), version, entry.schema),
      )
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0]
        const issuePath = firstIssue?.path.length
          ? issuePointer(basePath, raw, firstIssue.path)
          : basePath
        errors.push(
          reportError(
            'VALIDATION_FAILED',
            surfaceId,
            issuePath,
            firstIssue?.message ?? `Component "${raw.component}" failed schema validation.`,
          ),
        )
        continue
      }

      const [problem] = functionCallProblems(parsed.data, (catalogId) =>
        functionsOf(catalogId ?? defaultCatalogId),
      )
      if (problem) {
        errors.push(
          reportError(
            'VALIDATION_FAILED',
            surfaceId,
            issuePointer(basePath, raw, problem.path),
            problem.message,
          ),
        )
        continue
      }

      staged.set(raw.id, {
        id: raw.id,
        component: raw.component,
        catalogId: targetCatalogId,
        props: parsed.data,
        accessibility: raw['@accessibility'] ?? raw.accessibility,
      })
    }

    if (errors.length > 0) return { errors }

    // Validate optional allowedParents / allowedChildren constraints against the staged graph.
    for (const record of staged.values()) {
      const parentEntry = catalogs.get(record.catalogId)?.components.get(record.component)
      for (const childId of extractChildIds(record.props)) {
        const child = staged.get(childId)
        if (!child) continue
        if (
          parentEntry?.allowedChildren &&
          !parentEntry.allowedChildren.includes(child.component)
        ) {
          errors.push(
            reportError(
              'UNALLOWED_CHILD',
              surfaceId,
              `/components/${record.id}`,
              `Component "${record.component}" does not allow child component "${child.component}".`,
            ),
          )
        }
        const childEntry = catalogs.get(child.catalogId)?.components.get(child.component)
        if (childEntry?.allowedParents && !childEntry.allowedParents.includes(record.component)) {
          errors.push(
            reportError(
              'UNALLOWED_PARENT',
              surfaceId,
              `/components/${child.id}`,
              `Component "${child.component}" is not allowed under parent "${record.component}".`,
            ),
          )
        }
      }
    }

    if (errors.length > 0) return { errors }
    return { nextMap: staged, errors }
  }

  const processMessage = (raw: unknown): RendererToAgentErrorMessage[] => {
    const parsed = AgentToRendererMessageSchema.safeParse(raw)
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]
      const surfaceId =
        typeof raw === 'object' && raw !== null
          ? ((
              (raw as Record<string, { surfaceId?: string }>).createSurface ??
              (raw as Record<string, { surfaceId?: string }>).updateComponents ??
              (raw as Record<string, { surfaceId?: string }>).updateDataModel ??
              (raw as Record<string, { surfaceId?: string }>).deleteSurface
            )?.surfaceId ?? 'unknown')
          : 'unknown'
      return [
        reportError(
          'VALIDATION_FAILED',
          surfaceId,
          firstIssue?.path.length ? `/${firstIssue.path.join('/')}` : '/',
          firstIssue?.message ?? 'Invalid A2UI message envelope.',
          claimedVersion(raw),
        ),
      ]
    }

    const message: AgentToRendererMessage = parsed.data

    if ('createSurface' in message) {
      const { surfaceId, catalogId, sendDataModel, components, dataModel } = message.createSurface
      if (surfaces.has(surfaceId)) {
        return [
          reportError(
            'DUPLICATE_SURFACE',
            surfaceId,
            '/createSurface/surfaceId',
            `Surface "${surfaceId}" already exists.`,
          ),
        ]
      }
      const resolvedCatalogId = catalogId ?? options.catalogs[0]?.id ?? ''
      if (!catalogs.has(resolvedCatalogId)) {
        return [
          reportError(
            'UNKNOWN_CATALOG',
            surfaceId,
            '/createSurface/catalogId',
            `Catalog "${resolvedCatalogId}" is not registered.`,
            message.version,
          ),
        ]
      }

      let validatedComponents = new Map<string, ValidatedComponentRecord>()
      if (components) {
        const result = validateComponentBatch(
          surfaceId,
          resolvedCatalogId,
          message.version,
          validatedComponents,
          components,
        )
        if (result.errors.length > 0) return result.errors
        if (result.nextMap) validatedComponents = result.nextMap
      }

      surfaces.set(surfaceId, {
        surfaceId,
        catalogId: resolvedCatalogId,
        protocolVersion: message.version,
        sendDataModel: Boolean(sendDataModel),
        components: validatedComponents,
        dataModel: dataModel ? { ...dataModel } : {},
      })
      notify()
      return []
    }

    if ('updateComponents' in message) {
      const { surfaceId, components } = message.updateComponents
      const surface = surfaces.get(surfaceId)
      if (!surface) {
        return [
          reportError(
            'UNKNOWN_SURFACE',
            surfaceId,
            '/updateComponents/surfaceId',
            `Surface "${surfaceId}" does not exist.`,
            message.version,
          ),
        ]
      }

      const result = validateComponentBatch(
        surfaceId,
        surface.catalogId,
        message.version,
        surface.components,
        components,
      )
      if (result.errors.length > 0 || !result.nextMap) return result.errors

      surfaces.set(surfaceId, {
        ...surface,
        components: result.nextMap,
      })
      notify()
      return []
    }

    if ('updateDataModel' in message) {
      const { surfaceId, path, value } = message.updateDataModel
      const surface = surfaces.get(surfaceId)
      if (!surface) {
        return [
          reportError(
            'UNKNOWN_SURFACE',
            surfaceId,
            '/updateDataModel/surfaceId',
            `Surface "${surfaceId}" does not exist.`,
            message.version,
          ),
        ]
      }

      surfaces.set(surfaceId, {
        ...surface,
        dataModel: setAtPointer(surface.dataModel, path, value),
      })
      notify()
      return []
    }

    if ('deleteSurface' in message) {
      const { surfaceId } = message.deleteSurface
      if (!surfaces.has(surfaceId)) {
        return [
          reportError(
            'UNKNOWN_SURFACE',
            surfaceId,
            '/deleteSurface/surfaceId',
            `Surface "${surfaceId}" does not exist.`,
            message.version,
          ),
        ]
      }
      surfaces.delete(surfaceId)
      notify()
      return []
    }

    return []
  }

  const processMessages = (messages: readonly unknown[]): RendererToAgentErrorMessage[] => {
    const errors: RendererToAgentErrorMessage[] = []
    for (const message of messages) {
      errors.push(...processMessage(message))
    }
    return errors
  }

  /**
   * `inherited` is the catalog of the template a call is written in. Only the
   * call an action names may have an effect: text bound from data can hold a
   * template too, and drawing it must not open a link.
   */
  const callFunction = (
    surface: A2uiSurfaceSnapshot,
    call: FunctionCall,
    scopePath: string,
    inherited?: string,
    fromAction = false,
  ): unknown => {
    const catalogId = call.catalogId ?? inherited
    const args = Object.fromEntries(
      Object.entries(call.args ?? {}).map(([key, value]) => [
        key,
        inherited !== undefined && isFunctionCall(value)
          ? callFunction(surface, value, scopePath, inherited)
          : resolveDynamicValue(surface, value, scopePath),
      ]),
    )
    if (call['@call'] === INDEX_FUNCTION) {
      const index = templateIndex(scopePath)
      return index === undefined ? undefined : index + Number(args.offset ?? 0)
    }
    const owner = catalogId ?? surface.catalogId
    const known = findFunction(functionsOf(owner) ?? {}, call['@call'])
    if (!known || (known.returnType === 'void' && !fromAction)) return undefined
    return known.run(args, {
      resolve: (value) =>
        isFunctionCall(value)
          ? callFunction(surface, value, scopePath, owner)
          : resolveDynamicValue(surface, value, scopePath),
    })
  }

  const resolveDynamicValue = (
    surface: A2uiSurfaceSnapshot,
    value: unknown,
    scopePath: string,
  ): unknown => {
    if (isDataBinding(value)) {
      const absolute = resolvePointerPath(bindingPath(value), scopePath)
      return getAtPointer(surface.dataModel, absolute)
    }
    if (isFunctionCall(value)) {
      return callFunction(surface, value, scopePath)
    }
    if (Array.isArray(value)) {
      return value.map((item) => resolveDynamicValue(surface, item, scopePath))
    }
    if (typeof value === 'object' && value !== null) {
      const resolved: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(value)) {
        resolved[k] = resolveDynamicValue(surface, v, scopePath)
      }
      return resolved
    }
    return value
  }

  const resolveProps = (
    surface: A2uiSurfaceSnapshot,
    record: ValidatedComponentRecord,
    scopePath: string,
  ): Record<string, unknown> => {
    const resolved: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(record.props)) {
      if (key === 'children' || key === 'child' || key === 'action') {
        // Structural references and actions stay intact; action context resolves at dispatch time.
        resolved[key] = value
      } else {
        resolved[key] = resolveDynamicValue(surface, value, scopePath)
      }
    }
    return resolved
  }

  const resolveAccessibility = (
    surface: A2uiSurfaceSnapshot,
    accessibility: AccessibilityAttributes | undefined,
    scopePath: string,
  ): ResolvedAccessibility => {
    if (!accessibility) return {}
    const label = accessibility.label
      ? resolveDynamicValue(surface, accessibility.label, scopePath)
      : undefined
    const description = accessibility.description
      ? resolveDynamicValue(surface, accessibility.description, scopePath)
      : undefined
    const hidden =
      accessibility.hidden !== undefined
        ? resolveDynamicValue(surface, accessibility.hidden, scopePath)
        : undefined
    return {
      ...(typeof label === 'string' ? { label } : {}),
      ...(typeof description === 'string' ? { description } : {}),
      ...(accessibility.live ? { live: accessibility.live } : {}),
      ...(typeof hidden === 'boolean' ? { hidden } : {}),
    }
  }

  const resolveChildren = (
    surface: A2uiSurfaceSnapshot,
    children: ChildList | undefined,
    scopePath: string,
  ): readonly ResolvedChildRef[] => {
    if (!children) return []
    if (Array.isArray(children)) {
      return children.map((id, index) => ({
        id,
        scopePath,
        key: `${id}@${scopePath}#${index}`,
      }))
    }
    const listPath = resolvePointerPath(children.path, scopePath)
    const target = getAtPointer(surface.dataModel, listPath)
    if (!Array.isArray(target)) return []
    const base = listPath === '/' ? '' : listPath.replace(/\/$/, '')
    return target.map((_item, index) => {
      const itemScope = `${base}/${index}`
      return {
        id: children.componentId,
        scopePath: itemScope,
        key: `${children.componentId}@${itemScope}`,
      }
    })
  }

  const evaluateChecks = (
    surface: A2uiSurfaceSnapshot,
    checks: readonly CheckRule[] | undefined,
    scopePath: string,
  ): readonly string[] => {
    if (!checks || checks.length === 0) return []
    const failed: string[] = []
    for (const rule of checks) {
      const result = resolveDynamicValue(surface, rule.condition, scopePath)
      if (toBoolean(result)) continue
      const message = resolveDynamicValue(surface, rule.message, scopePath)
      // A failure always says something: with nothing to report, the surface
      // would count as valid.
      failed.push(
        typeof message === 'string' && message
          ? message
          : failureMessage(rule.condition, result, (id) => functionsOf(id ?? surface.catalogId)),
      )
    }
    return failed
  }

  const validateSurface = (
    surfaceId: string,
    rootId = 'root',
  ): Readonly<Record<string, readonly string[]>> => {
    const surface = surfaces.get(surfaceId)
    if (!surface?.components.has(rootId)) return {}
    const results: Record<string, readonly string[]> = {}
    const visited = new Set<string>()

    const walk = (componentId: string, scopePath: string, ancestors: ReadonlySet<string>): void => {
      const edgeKey = `${componentId}@${scopePath}`
      if (ancestors.has(edgeKey) || visited.has(edgeKey)) return
      const record = surface.components.get(componentId)
      if (!record) return
      visited.add(edgeKey)

      const checks = componentChecks(record.props)
      if (checks && checks.length > 0) {
        const failed = evaluateChecks(surface, checks, scopePath)
        if (failed.length > 0) {
          const key = scopePath === '/' ? record.id : `${record.id}@${scopePath}`
          results[key] = failed
        }
      }

      const nextAncestors = new Set(ancestors)
      nextAncestors.add(edgeKey)

      const children = record.props.children as ChildList | undefined
      if (children) {
        for (const ref of resolveChildren(surface, children, scopePath)) {
          walk(ref.id, ref.scopePath, nextAncestors)
        }
      }
      for (const singleKey of ['child', 'content', 'trigger'] as const) {
        const ref = record.props[singleKey]
        if (typeof ref === 'string') walk(ref, scopePath, nextAncestors)
      }
      for (const listKey of ['tabs', 'items'] as const) {
        const entries = record.props[listKey]
        if (!Array.isArray(entries)) continue
        for (const entry of entries) {
          if (typeof entry === 'object' && entry !== null && 'child' in entry) {
            const childId = (entry as { child?: unknown }).child
            if (typeof childId === 'string') walk(childId, scopePath, nextAncestors)
          }
        }
      }
    }

    walk(rootId, '/', new Set<string>())
    return results
  }

  const dispatchAction = (
    surfaceId: string,
    sourceComponentId: string,
    action: A2uiAction,
    scopePath: string,
  ): RendererToAgentActionMessage | undefined => {
    const surface = surfaces.get(surfaceId)
    if (!surface) return undefined
    if ('functionCall' in action) {
      try {
        callFunction(surface, action.functionCall, scopePath, undefined, true)
      } catch (error) {
        const known = isA2uiFunctionError(error)
        reportError(
          known ? error.code : 'EXPRESSION_ERROR',
          surfaceId,
          `/components/${encodePointerSegment(sourceComponentId)}/action/functionCall`,
          known ? error.message : `"${action.functionCall['@call']}" failed.`,
        )
      }
      return undefined
    }
    const rawContext = action.event.context ?? {}
    const resolvedContext: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(rawContext)) {
      resolvedContext[key] = resolveDynamicValue(surface, val, scopePath)
    }
    const resolvedMessage = action.event.userMessage
      ? resolveDynamicValue(surface, action.event.userMessage, scopePath)
      : undefined
    const payload: RendererToAgentActionMessage = {
      version: surface.protocolVersion,
      action: {
        name: action.event.name,
        surfaceId,
        sourceComponentId,
        timestamp: now(),
        context: resolvedContext,
        ...(typeof resolvedMessage === 'string' ? { userMessage: resolvedMessage } : {}),
      },
      ...(surface.sendDataModel ? { dataModel: structuredClone(surface.dataModel) } : {}),
    }
    options.onAction?.(payload)
    return payload
  }

  const writeValue: A2uiStore['writeValue'] = (surfaceId, binding, scopePath, value) => {
    const surface = surfaces.get(surfaceId)
    if (!surface) return
    const nextValue = Array.isArray(value) ? [...value] : value
    surfaces.set(surfaceId, {
      ...surface,
      dataModel: setAtPointer(
        surface.dataModel,
        resolvePointerPath(bindingPath(binding), scopePath),
        nextValue,
      ),
    })
    notify()
  }

  return {
    catalogs,
    processMessages,
    processMessage,
    getSurface: (surfaceId) => surfaces.get(surfaceId),
    getSurfaceIds: () => Array.from(surfaces.keys()),
    getCatalog: (catalogId) => catalogs.get(catalogId),
    resolveDynamicValue,
    resolveProps,
    resolveAccessibility,
    resolveChildren,
    evaluateChecks,
    validateSurface,
    dispatchAction,
    writeValue,
    reportError,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

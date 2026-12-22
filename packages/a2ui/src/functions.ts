import { z } from '#zod'

/** How A2UI 1.0 reads any value where a boolean is expected. */
export function toBoolean(value: unknown): boolean {
  if (typeof value === 'string') return value.toLowerCase() === 'true'
  if (typeof value === 'object' && value !== null) return 'valid' in value && value.valid === true
  return Boolean(value)
}

export type A2uiFunctionReturnType = 'boolean' | 'string' | 'void'

export type A2uiFunctionErrorCode = 'EXPRESSION_ERROR' | 'URL_BLOCKED'

/** Thrown by a function an action runs. The store reports it to the agent. */
export class A2uiFunctionError extends Error {
  override readonly name = 'A2uiFunctionError'
  readonly code: A2uiFunctionErrorCode

  constructor(code: A2uiFunctionErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

/**
 * By name, not `instanceof`. The catalogs ship as source and the store as a
 * build, so an app has two copies of the class and one is not the other's.
 */
export function isA2uiFunctionError(error: unknown): error is A2uiFunctionError {
  return error instanceof Error && error.name === 'A2uiFunctionError'
}

export interface A2uiFunctionContext {
  /** Resolves a binding or a call written inside an argument, such as in a template. */
  readonly resolve: (value: unknown) => unknown
}

export interface A2uiFunction {
  readonly description: string
  readonly returnType: A2uiFunctionReturnType
  /** Shown when this fails as a check that has no message of its own. */
  readonly failureMessage?: string
  readonly args: z.ZodObject<z.ZodRawShape>
  /** Calls written inside an argument's text, to be checked with the message. */
  readonly embeddedCalls?: (args: Record<string, unknown>) => readonly FunctionCall[]
  readonly run: (
    args: Record<string, unknown>,
    context: A2uiFunctionContext,
  ) => boolean | string | undefined
}

export type A2uiFunctions = Readonly<Record<string, A2uiFunction>>

const condition = z
  .unknown()
  .refine((value) => value !== undefined)
  .meta({ description: 'A boolean, a data binding or a function call.' })
const conditions = z.object({ values: z.array(condition).min(2) }).strict()

const MAX_REGEX_PATTERN_LENGTH = 256
const MAX_EMAIL_LENGTH = 254

function isValidEmail(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (trimmed.length === 0 || trimmed.length > MAX_EMAIL_LENGTH) return false
  const at = trimmed.indexOf('@')
  if (at <= 0 || at !== trimmed.lastIndexOf('@')) return false
  const local = trimmed.slice(0, at)
  const domain = trimmed.slice(at + 1)
  if (!domain.includes('.') || domain.startsWith('.') || domain.endsWith('.')) return false
  if (domain.includes('..')) return false
  if (/\s/.test(local) || /\s/.test(domain)) return false
  return true
}

function toFiniteNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed === '') return undefined
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
}

/**
 * The condition, validation and formatting functions of Hozo's catalogs, and of
 * any catalog that names none of its own.
 */
export const a2uiFunctions: A2uiFunctions = {
  and: {
    description: 'True when every value is true.',
    returnType: 'boolean',
    args: conditions,
    run: ({ values }) => (values as unknown[]).every(toBoolean),
  },
  or: {
    description: 'True when any value is true.',
    returnType: 'boolean',
    args: conditions,
    run: ({ values }) => (values as unknown[]).some(toBoolean),
  },
  not: {
    description: 'True when the value is false.',
    returnType: 'boolean',
    args: z.object({ value: condition }).strict(),
    run: ({ value }) => !toBoolean(value),
  },
  required: {
    description: 'True when the value is neither missing nor empty.',
    returnType: 'boolean',
    failureMessage: 'This field is required.',
    args: z
      .object({ value: z.unknown().meta({ description: 'Usually a data binding.' }) })
      .strict(),
    run: ({ value }) =>
      value !== undefined &&
      value !== null &&
      value !== '' &&
      !(Array.isArray(value) && value.length === 0),
  },
  regex: {
    description: 'True when a string value matches the given regular expression pattern.',
    returnType: 'boolean',
    args: z
      .object({
        value: z.unknown().meta({ description: 'String value or data binding to test.' }),
        pattern: z
          .string()
          .min(1)
          .max(MAX_REGEX_PATTERN_LENGTH)
          .meta({ description: 'ECMAScript regular expression source.' }),
      })
      .strict(),
    run: ({ value, pattern }) => {
      if (typeof value !== 'string' || typeof pattern !== 'string') return false
      if (pattern.length === 0 || pattern.length > MAX_REGEX_PATTERN_LENGTH) return false
      try {
        return new RegExp(pattern, 'u').test(value)
      } catch {
        return false
      }
    },
  },
  length: {
    description: 'True when a string or array length is within the optional min/max bounds.',
    returnType: 'boolean',
    args: z
      .object({
        value: z.unknown().meta({ description: 'String or array value to measure.' }),
        min: z.number().int().min(0).optional(),
        max: z.number().int().min(0).optional(),
      })
      .strict(),
    run: ({ value, min, max }) => {
      const len = typeof value === 'string' || Array.isArray(value) ? value.length : -1
      if (len < 0) return false
      if (typeof min === 'number' && len < min) return false
      if (typeof max === 'number' && len > max) return false
      return true
    },
  },
  numeric: {
    description:
      'True when a value is a finite number (or numeric string) within optional min/max bounds.',
    returnType: 'boolean',
    args: z
      .object({
        value: z.unknown().meta({ description: 'Number or numeric string to validate.' }),
        min: z.number().optional(),
        max: z.number().optional(),
      })
      .strict(),
    run: ({ value, min, max }) => {
      const parsed = toFiniteNumber(value)
      if (parsed === undefined) return false
      if (typeof min === 'number' && parsed < min) return false
      if (typeof max === 'number' && parsed > max) return false
      return true
    },
  },
  email: {
    description: 'True when the value is a syntactically valid email address.',
    returnType: 'boolean',
    failureMessage: 'Enter a valid email address.',
    args: z
      .object({ value: z.unknown().meta({ description: 'Email string to validate.' }) })
      .strict(),
    run: ({ value }) => isValidEmail(value),
  },
  formatString: {
    description:
      'Replaces {key} placeholders in a template string with resolved values from the values map.',
    returnType: 'string',
    args: z
      .object({
        template: z.string().meta({ description: 'Template with {key} placeholders.' }),
        values: z.record(z.string(), z.unknown()).optional(),
      })
      .strict(),
    run: ({ template, values }) => {
      if (typeof template !== 'string') return ''
      const map =
        typeof values === 'object' && values !== null && !Array.isArray(values)
          ? (values as Record<string, unknown>)
          : undefined
      if (!map) return template
      return template.replace(/\{([^{}]+)\}/g, (match, key: string) => {
        if (!Object.hasOwn(map, key)) return match
        const val = map[key]
        return val === undefined || val === null ? '' : String(val)
      })
    },
  },
}

/** The one function A2UI v1.0 defines outside any catalog. */
export const INDEX_FUNCTION = '@index'
const IndexArgsSchema = z
  .object({ offset: z.union([z.number(), z.record(z.string(), z.unknown())]).optional() })
  .strict()

export interface FunctionCall {
  '@call': string
  catalogId?: string
  args?: Record<string, unknown>
}

export function isFunctionCall(value: unknown): value is FunctionCall {
  return typeof value === 'object' && value !== null && '@call' in value
}

/** A function an agent named, and never something from `Object.prototype`. */
export function findFunction(functions: A2uiFunctions, name: string): A2uiFunction | undefined {
  return Object.hasOwn(functions, name) ? functions[name] : undefined
}

// The shape alone. Which functions exist depends on the catalog, so the store
// checks names and arguments when a message arrives (`functionCallProblems`).
export const FunctionCallSchema = z
  .object({
    '@call': z.string().min(1).meta({
      description:
        'A function of this catalog, or `@index`: the 0-based position of the current item, only inside a template child, plus an optional `offset`.',
    }),
    catalogId: z.string().min(1).optional(),
    args: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()

export interface FunctionCallProblem {
  readonly path: readonly (string | number)[]
  readonly message: string
}

/**
 * What is wrong with the function calls anywhere inside a component's props.
 * `functionsFor` gives the functions of a call's own catalog, or of the default.
 */
export function functionCallProblems(
  value: unknown,
  functionsFor: (catalogId: string | undefined) => A2uiFunctions | undefined,
): FunctionCallProblem[] {
  const problems: FunctionCallProblem[] = []

  // `template` is set for calls written inside a template's text. They belong to
  // the template's catalog, and a path can only point at the text itself.
  const checkCall = (
    call: FunctionCall,
    path: readonly (string | number)[],
    template?: { readonly catalogId: string | undefined },
  ): void => {
    const name = call['@call']
    const report = (message: string) => {
      problems.push({ path, message })
    }
    if (name === INDEX_FUNCTION) {
      if (!IndexArgsSchema.safeParse(call.args ?? {}).success)
        report(`Invalid arguments for "${INDEX_FUNCTION}".`)
      return
    }
    const catalogId = call.catalogId ?? template?.catalogId
    const functions = functionsFor(catalogId)
    if (!functions) {
      report(`Catalog "${catalogId}" is not registered.`)
      return
    }
    const known = findFunction(functions, name)
    if (!known) {
      report(`Unknown function "${name}".`)
      return
    }
    const isAction =
      !template && path.length === 2 && path[0] === 'action' && path[1] === 'functionCall'
    if (known.returnType === 'void' && !isAction) {
      report(`"${name}" can only run from an action.`)
      return
    }
    const parsed = known.args.safeParse(call.args ?? {})
    if (!parsed.success) {
      report(`Invalid arguments for "${name}": ${parsed.error.issues[0]?.message}`)
      return
    }
    walk(call.args, template ? path : [...path, 'args'], template)
    let embedded: readonly FunctionCall[] = []
    try {
      embedded = known.embeddedCalls?.(call.args ?? {}) ?? []
    } catch (error) {
      report(`Invalid arguments for "${name}": ${error instanceof Error ? error.message : error}`)
    }
    for (const inner of embedded) checkCall(inner, path, { catalogId })
  }

  const walk = (
    node: unknown,
    path: readonly (string | number)[],
    template?: { readonly catalogId: string | undefined },
  ): void => {
    if (typeof node !== 'object' || node === null) return
    if (isFunctionCall(node)) {
      checkCall(node, path, template)
      return
    }
    for (const [key, item] of Object.entries(node))
      walk(item, template ? path : [...path, Array.isArray(node) ? Number(key) : key], template)
  }

  walk(value, [])
  return problems
}

import { z } from '#zod'

/** How A2UI 1.0 reads any value where a boolean is expected. */
export function toBoolean(value: unknown): boolean {
  if (typeof value === 'string') return value.toLowerCase() === 'true'
  if (typeof value === 'object' && value !== null) return 'valid' in value && value.valid === true
  return Boolean(value)
}

export type A2uiFunctionReturnType = 'boolean' | 'string'

export interface A2uiFunction {
  readonly description: string
  readonly returnType: A2uiFunctionReturnType
  /** Shown when this fails as a check that has no message of its own. */
  readonly failureMessage?: string
  readonly args: z.ZodObject<z.ZodRawShape>
  readonly run: (args: Record<string, unknown>) => boolean | string
}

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
 * Standard condition, validation, and string-formatting functions for A2UI v1.0.
 */
export const a2uiFunctions: Readonly<Record<string, A2uiFunction>> = {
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
  args?: Record<string, unknown>
}

export function isFunctionCall(value: unknown): value is FunctionCall {
  return typeof value === 'object' && value !== null && '@call' in value
}

function checkCall(call: FunctionCall, context: z.RefinementCtx): void {
  // An agent chooses the name, so `constructor` must not find anything.
  const known =
    call['@call'] === INDEX_FUNCTION
      ? { args: IndexArgsSchema }
      : Object.hasOwn(a2uiFunctions, call['@call'])
        ? a2uiFunctions[call['@call']]
        : undefined
  const parsed = known?.args.safeParse(call.args ?? {})
  if (!parsed?.success) {
    context.addIssue({
      code: 'custom',
      message: known
        ? `Invalid arguments for "${call['@call']}": ${parsed?.error.issues[0]?.message}`
        : `Unknown function "${call['@call']}".`,
    })
    return
  }
  for (const arg of Object.values(call.args ?? {}).flat())
    if (isFunctionCall(arg)) checkCall(arg, context)
}

export const FunctionCallSchema = z
  .object({
    '@call': z.enum([...Object.keys(a2uiFunctions), INDEX_FUNCTION]).meta({
      description:
        'A function of this catalog, or `@index`: the 0-based position of the current item, only inside a template child, plus an optional `offset`.',
    }),
    args: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
  // Checked here and not in the shape: a recursive schema exports as a `$ref`
  // that the catalog's per-component schemas cannot hold.
  .superRefine(checkCall)

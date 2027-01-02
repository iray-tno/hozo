import { z } from '#zod'
import { parseTemplate, type TemplatePart } from './expression.ts'
import {
  type A2uiFunction,
  A2uiFunctionError,
  a2uiFunctions,
  type FunctionCall,
  isFunctionCall,
  toBoolean,
} from './functions.ts'
import {
  DynamicBooleanSchema,
  DynamicNumberSchema,
  DynamicStringSchema,
  isDataBinding,
} from './protocol.ts'
import { regexProblem } from './regex-guard.ts'
import { isAllowedUrl } from './url-policy.ts'

export interface A2uiBasicFunctionsOptions {
  /** For numbers, currency, month and day names, and plurals. The device's by default. */
  readonly locale?: string
  /** Opens a link the URL policy has allowed. Without one, `openUrl` reports an error. */
  readonly openUrl?: (url: string) => void
}

const MAX_REGEX_VALUE_LENGTH = 4096

/** A number, or the text of a decimal one. `0x10`, `1_000` and `Infinity` are not. */
function toDecimal(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value !== 'string' || !/^\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?\s*$/i.test(value))
    return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function toText(value: unknown): string {
  if (value === undefined || value === null) return ''
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

function formatNumber(
  { value, decimals, grouping, currency }: Record<string, unknown>,
  locale: string | undefined,
): string {
  const number = toDecimal(value)
  if (number === undefined) return ''
  const digits = toDecimal(decimals)
  try {
    return new Intl.NumberFormat(locale, {
      ...(currency === undefined ? {} : { style: 'currency', currency: String(currency) }),
      ...(digits === undefined
        ? {}
        : { minimumFractionDigits: digits, maximumFractionDigits: digits }),
      useGrouping: grouping === undefined || grouping === null || toBoolean(grouping),
    }).format(number)
  } catch {
    // An unknown currency, or a number of decimals no formatter takes.
    return ''
  }
}

const DATE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3})\d*)?)?(Z|[+-]\d{2}:?\d{2})?)?$/i

/**
 * The date and time as written, held in a `Date`'s UTC fields, so that the
 * device's time zone never moves them. `instant` applies the written offset.
 */
function readDate(value: unknown): { written: Date; instant: Date } | undefined {
  if (typeof value === 'number') {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? undefined : { written: date, instant: date }
  }
  const match = typeof value === 'string' ? DATE.exec(value.trim()) : null
  if (!match) return undefined
  const [year, month, day, hour, minute, second] = match
    .slice(1, 7)
    .map((part) => Number(part ?? 0)) as [number, number, number, number, number, number]
  const milliseconds = Number((match[7] ?? '').padEnd(3, '0'))
  if (hour > 23 || minute > 59 || second > 59) return undefined
  const written = new Date(Date.UTC(year, month - 1, day, hour, minute, second, milliseconds))
  // `Date` turns 30 February into 2 March.
  if (written.getUTCMonth() !== month - 1 || written.getUTCDate() !== day) return undefined
  const offset = /^([+-])(\d{2}):?(\d{2})$/.exec(match[8] ?? '')
  const minutes = offset
    ? (offset[1] === '-' ? -1 : 1) * (Number(offset[2]) * 60 + Number(offset[3]))
    : 0
  return { written, instant: new Date(written.getTime() - minutes * 60_000) }
}

function formatDate(
  { value, format }: Record<string, unknown>,
  locale: string | undefined,
): string {
  const read = readDate(value)
  if (!read || typeof format !== 'string') return ''
  if (format === 'ISO') return read.instant.toISOString()
  const date = read.written
  const name = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(date)
  const pad = (number: number, length: number) => String(number).padStart(length, '0')
  const field = (token: string): string => {
    const { length } = token
    switch (token[0]) {
      case 'y':
        return length === 2
          ? pad(date.getUTCFullYear() % 100, 2)
          : pad(date.getUTCFullYear(), length)
      case 'M':
        if (length >= 3) return name({ month: length === 3 ? 'short' : 'long' })
        return pad(date.getUTCMonth() + 1, length)
      case 'd':
        return pad(date.getUTCDate(), length)
      case 'E':
        return name({ weekday: length <= 3 ? 'short' : 'long' })
      case 'h':
        return pad(date.getUTCHours() % 12 || 12, length)
      case 'H':
        return pad(date.getUTCHours(), length)
      case 'm':
        return pad(date.getUTCMinutes(), length)
      case 's':
        return pad(date.getUTCSeconds(), length)
      case 'a':
        return date.getUTCHours() < 12 ? 'AM' : 'PM'
      default:
        return token
    }
  }
  // Quoted text is literal, and two quotes are one quote.
  return format.replace(/''|'((?:[^']|'')*)'|([A-Za-z])\2*/g, (token, quoted?: string) => {
    if (token === "''") return "'"
    return quoted === undefined ? field(token) : quoted.replaceAll("''", "'")
  })
}

const PLURAL_CATEGORIES = ['zero', 'one', 'two', 'few', 'many'] as const

function pluralize(args: Record<string, unknown>, locale: string | undefined): string {
  const count = toDecimal(args.value)
  if (count !== undefined) {
    const exact = (['zero', 'one', 'two'] as const)[count]
    // An empty string is an answer, so only a missing one falls through.
    if (exact && typeof args[exact] === 'string') return args[exact]
    // Hermes has no `Intl.PluralRules`. `other` is the one form always given.
    const category =
      typeof Intl.PluralRules === 'function' ? new Intl.PluralRules(locale).select(count) : 'other'
    if (category !== 'other' && typeof args[category] === 'string') return args[category]
  }
  return toText(args.other)
}

const embeddedCalls = (parts: readonly TemplatePart[]): FunctionCall[] =>
  parts.flatMap((part) => (isFunctionCall(part) ? [part as FunctionCall] : []))

/**
 * The 14 functions of A2UI's Basic Catalog. Conditions Hozo's own catalog also
 * has are shared; `formatString` is not, as the two take different arguments.
 */
export function createA2uiBasicFunctions(
  options: A2uiBasicFunctionsOptions = {},
): Readonly<Record<string, A2uiFunction>> {
  const { locale, openUrl } = options
  const { and, or, not, required, email, numeric } = a2uiFunctions as Record<
    'and' | 'or' | 'not' | 'required' | 'email' | 'numeric',
    A2uiFunction
  >
  return {
    and,
    or,
    not,
    required,
    email: {
      ...email,
      // The Basic Catalog also wants two letters or more after the last dot.
      run: (args, context) =>
        email.run(args, context) === true && /\.[^.]{2,}$/.test(String(args.value).trim()),
    },
    numeric: {
      ...numeric,
      run: (args, context) => numeric.run({ ...args, value: toDecimal(args.value) }, context),
    },
    length: {
      description: 'True when a string or array length is within the min/max bounds.',
      returnType: 'boolean',
      args: z
        .object({
          value: z.unknown().meta({ description: 'String or array value to measure.' }),
          min: z.number().int().min(0).optional(),
          max: z.number().int().min(0).optional(),
        })
        .strict(),
      run: ({ value, min, max }) => {
        // A field nobody has filled in is as long as an empty one.
        const measured = value ?? ''
        if (typeof measured !== 'string' && !Array.isArray(measured)) return false
        return (
          measured.length >= (typeof min === 'number' ? min : 0) &&
          measured.length <= (typeof max === 'number' ? max : Number.POSITIVE_INFINITY)
        )
      },
    },
    regex: {
      description: 'True when a string value matches the given regular expression pattern.',
      returnType: 'boolean',
      args: z
        .object({
          value: DynamicStringSchema,
          pattern: z
            .string()
            .superRefine((pattern, context) => {
              const problem = regexProblem(pattern)
              if (problem)
                context.addIssue({ code: 'custom', message: `Pattern refused: ${problem}` })
            })
            .meta({
              description:
                'ECMAScript pattern, matched with the `u` flag. No backreferences, lookbehind, named groups or `\\p{}`, and nothing that can backtrack without limit.',
            }),
        })
        .strict(),
      run: ({ value, pattern }) => {
        const text = toText(value)
        const source = String(pattern)
        if ([...text].length > MAX_REGEX_VALUE_LENGTH || regexProblem(source)) return false
        try {
          return new RegExp(source, 'u').test(text)
        } catch {
          return false
        }
      },
    },
    formatString: {
      description:
        // biome-ignore lint/suspicious/noTemplateCurlyInString: the syntax being described
        "Fills `${expression}` in `value`: a data path (`${/user/name}`), or a function with named arguments (`${formatDate(value: ${/date}, format: 'MMM d')}`). Write `\\${` for a literal one.",
      returnType: 'string',
      args: z.object({ value: DynamicStringSchema }).strict(),
      embeddedCalls: ({ value }) =>
        typeof value === 'string' ? embeddedCalls(parseTemplate(value)) : [],
      run: ({ value }, { resolve }) => {
        const template = toText(value)
        let parts: readonly TemplatePart[]
        try {
          parts = parseTemplate(template)
        } catch {
          // Only text bound from the data model gets here: a template in the
          // message itself was read when the message arrived.
          return template
        }
        return parts
          .map((part) => toText(isDataBinding(part) || isFunctionCall(part) ? resolve(part) : part))
          .join('')
      },
    },
    formatNumber: {
      description: 'A number in the user’s locale.',
      returnType: 'string',
      args: z
        .object({
          value: DynamicNumberSchema,
          decimals: DynamicNumberSchema.optional(),
          grouping: DynamicBooleanSchema.optional(),
        })
        .strict(),
      run: ({ value, decimals, grouping }) => formatNumber({ value, decimals, grouping }, locale),
    },
    formatCurrency: {
      description: 'An amount of money in the user’s locale. `currency` is an ISO 4217 code.',
      returnType: 'string',
      args: z
        .object({
          value: DynamicNumberSchema,
          currency: DynamicStringSchema,
          decimals: DynamicNumberSchema.optional(),
          grouping: DynamicBooleanSchema.optional(),
        })
        .strict(),
      run: (args) => formatNumber({ ...args, currency: toText(args.currency) }, locale),
    },
    formatDate: {
      description:
        "A date as a Unicode TR35 pattern has it, such as `MMM d, yyyy` or `h:mm a`. Quote literal words: `EEEE 'at' h:mm a`.",
      returnType: 'string',
      args: z
        .object({
          value: z.unknown().meta({ description: 'An ISO 8601 date, or milliseconds.' }),
          format: DynamicStringSchema,
        })
        .strict(),
      run: (args) => formatDate(args, locale),
    },
    pluralize: {
      description:
        'The text for a count: `zero`, `one` and `two` for exactly those, otherwise the locale’s plural category, otherwise `other`.',
      returnType: 'string',
      args: z
        .object({
          value: DynamicNumberSchema,
          ...Object.fromEntries(
            PLURAL_CATEGORIES.map((category) => [category, DynamicStringSchema.optional()]),
          ),
          other: DynamicStringSchema,
        })
        .strict(),
      run: (args) => pluralize(args, locale),
    },
    openUrl: {
      description:
        'Opens an `https:`, `http:`, `mailto:` or `tel:` link. Only as an `action.functionCall`.',
      returnType: 'void',
      args: z.object({ url: DynamicStringSchema }).strict(),
      run: ({ url }) => {
        // The message leaves the URL out: it is the agent's text, on its way to a log.
        if (typeof url !== 'string' || !isAllowedUrl(url, 'navigation'))
          throw new A2uiFunctionError('URL_BLOCKED', 'openUrl refused a URL that is not allowed.')
        if (!openUrl)
          throw new A2uiFunctionError('EXPRESSION_ERROR', 'This app does not open links.')
        openUrl(url)
        return undefined
      },
    },
  }
}

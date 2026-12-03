import { z } from 'zod'

/** How A2UI 1.0 reads any value where a boolean is expected. */
export function toBoolean(value: unknown): boolean {
  if (typeof value === 'string') return value.toLowerCase() === 'true'
  if (typeof value === 'object' && value !== null) return 'valid' in value && value.valid === true
  return Boolean(value)
}

interface A2uiFunction {
  readonly description: string
  readonly args: z.ZodObject<z.ZodRawShape>
  readonly run: (args: Record<string, unknown>) => boolean
}

const condition = z
  .unknown()
  .refine((value) => value !== undefined)
  .meta({ description: 'A boolean, a data binding or a function call.' })
const conditions = z.object({ values: z.array(condition).min(2) }).strict()

/**
 * The conditions of A2UI's basic catalog. Its formatting functions and those
 * that check what was typed are left out.
 */
export const a2uiFunctions: Readonly<Record<string, A2uiFunction>> = {
  and: {
    description: 'True when every value is true.',
    args: conditions,
    run: ({ values }) => (values as unknown[]).every(toBoolean),
  },
  or: {
    description: 'True when any value is true.',
    args: conditions,
    run: ({ values }) => (values as unknown[]).some(toBoolean),
  },
  not: {
    description: 'True when the value is false.',
    args: z.object({ value: condition }).strict(),
    run: ({ value }) => !toBoolean(value),
  },
  required: {
    description: 'True when the value is neither missing nor empty.',
    args: z
      .object({ value: z.unknown().meta({ description: 'Usually a data binding.' }) })
      .strict(),
    run: ({ value }) =>
      value !== undefined &&
      value !== null &&
      value !== '' &&
      !(Array.isArray(value) && value.length === 0),
  },
}

export interface FunctionCall {
  '@call': string
  args: Record<string, unknown>
}

export function isFunctionCall(value: unknown): value is FunctionCall {
  return typeof value === 'object' && value !== null && '@call' in value
}

function checkCall(call: FunctionCall, context: z.RefinementCtx): void {
  // An agent chooses the name, so `constructor` must not find anything.
  const known = Object.hasOwn(a2uiFunctions, call['@call'])
    ? a2uiFunctions[call['@call']]
    : undefined
  const parsed = known?.args.safeParse(call.args)
  if (!parsed?.success) {
    context.addIssue({
      code: 'custom',
      message: known
        ? `Invalid arguments for "${call['@call']}": ${parsed?.error.issues[0]?.message}`
        : `Unknown function "${call['@call']}".`,
    })
    return
  }
  for (const arg of Object.values(call.args).flat())
    if (isFunctionCall(arg)) checkCall(arg, context)
}

export const FunctionCallSchema = z
  .object({
    '@call': z.enum(Object.keys(a2uiFunctions)),
    args: z.record(z.string(), z.unknown()),
  })
  .strict()
  // Checked here and not in the shape: a recursive schema exports as a `$ref`
  // that the catalog's per-component schemas cannot hold.
  .superRefine(checkCall)

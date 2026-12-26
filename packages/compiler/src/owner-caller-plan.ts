// RFC010 preview only. No adapter imports this module or trusts shadow data
// as an audit. Discovery belongs to the parser; styles belong to the backend.
import { createHash } from 'node:crypto'
import { namespaceHozoClasses } from './class-namespace.ts'
import {
  CLOSED_LIST_JOIN,
  type CompileDiagnostic,
  type Compiler,
  inspectOwnerClassSlots,
  type NativeCompileOptions,
  type OwnerSlotSite,
  type PreparedModule,
  type PreparedTailwindContext,
} from './index.ts'
import {
  nativeOwnerCarrier,
  type OwnerCarrierAssessment,
  webOwnerCarrier,
} from './owner-caller-carrier.ts'
import { type OwnerShape, parseOwnerContractShadow } from './owner-contract.ts'
import type { SourceEdit } from './source-provenance.ts'

export interface OwnerCallerPreview {
  scope: 'explicit-direct-compiler-preview' | 'explicit-collected-compiler-preview'
  /** Exact emit capability, not an inferred project/manifest identity. */
  contextFingerprint?: string
  code: string
  /** Present only for Web preparation; the adapter owns companion CSS delivery. */
  css?: string
  /** Actual parser-coordinate replacements, never a diff of generated JSX. */
  edits: SourceEdit[]
  /** Native-only declarations from this planner. Not an inferred zero-length edit. */
  modulePrelude?: SourceEdit
  diagnostics: CompileDiagnostic[]
  findings: {
    spanStart: number
    spanEnd: number
    disposition: 'prepared-literal' | 'prepared-mixed' | 'prepared-partial' | 'retained'
    reason?: string
    /** Preparation messages have no falsely remapped synthetic-source spans. */
    notes: string[]
  }[]
}

/** @internal One explicitly selected shadow contract, not manifest lookup.
 * Carriers must be equivalent on every declared host shape. Stateful
 * carriers additionally require explicit input/destination declarations.
 * ABI/owner auditing remains separate.
 */
interface OwnerCallerOptions {
  target?: 'native' | 'web'
  source: string
  imported: string | readonly string[]
  shadow: string
  sourceFile?: string
  experimentalNativePartial?: boolean
  planPrefix?: string
}

function explicitNativeEvents(shape: OwnerShape): OwnerShape['events'] | undefined {
  if (
    (shape.nativeHost === 'View' && shape.events.length > 0) ||
    (shape.nativeHost === 'Pressable' && shape.events.length > 0 && shape.events.length < 4)
  )
    return shape.events
  return undefined
}

function syntheticPrimitiveFor(shape: OwnerShape, web: boolean): string {
  if (!web) return shape.nativeHost!
  if (shape.nativeHost !== null) return shape.nativeHost
  switch (shape.webHost) {
    case 'button':
    case 'select':
    case 'td':
      return 'Pressable'
    case 'label':
    case 'span':
    case 'figcaption':
      return 'Text'
    case 'textarea':
      return 'TextInput'
    default:
      return 'View'
  }
}

function preparationOptions(shape: OwnerShape): NativeCompileOptions {
  const ownerEvents = explicitNativeEvents(shape)
  return {
    ownerStyle: true,
    ...(shape.inputs && {
      ownerFacts: shape.inputs.facts,
      ownerText: shape.inputs.splitText ? ('split' as const) : undefined,
    }),
    ...(ownerEvents && { ownerEvents }),
  }
}

export function previewOwnerLiteralCallers(
  source: string,
  compiler: Compiler,
  options: OwnerCallerOptions,
): OwnerCallerPreview {
  return collectOwnerLiteralCallers(source, options, (input, shape, stateSlot) => () => {
    if (options.target === 'web') {
      const module = compiler.prepareWebModule(input, undefined, {
        ownerClass: true,
        ...(stateSlot && { stateSlot: true }),
      })
      try {
        return webOwnerCarrier(module.preview(), shape)
      } finally {
        module.dispose()
      }
    }
    return nativeOwnerCarrier(
      compiler.compileNativeModule(
        input,
        undefined,
        'OwnerPreparation.tsx',
        preparationOptions(shape),
      ),
      shape,
    )
  })()
}

/** @internal A participant in the existing finite collect/prepare/emit batch.
 * Capture owned IR before suspension; every shape consumes the supplied context.
 * No context setter, direct fallback or additional authority is installed.
 */
export function prepareOwnerLiteralCallers(
  source: string,
  compiler: Compiler,
  options: OwnerCallerOptions,
): PreparedModule<OwnerCallerPreview> {
  const owned: PreparedModule<unknown>[] = []
  let plan: ReturnType<typeof collectOwnerLiteralCallers> | undefined
  const dispose = () => {
    plan = undefined
    for (const module of owned.splice(0)) module.dispose()
  }
  try {
    plan = collectOwnerLiteralCallers(source, options, (input, shape, stateSlot) => {
      if (options.target === 'web') {
        const module = compiler.prepareWebModule(input, undefined, {
          ownerClass: true,
          ...(stateSlot && { stateSlot: true }),
        })
        owned.push(module)
        return (context) => webOwnerCarrier(module.emit(context!), shape)
      }
      const module = compiler.prepareNativeModule(
        input,
        undefined,
        'OwnerPreparation.tsx',
        preparationOptions(shape),
      )
      owned.push(module)
      return (context) => nativeOwnerCarrier(module.emit(context!), shape)
    })
    const candidates = Object.freeze([...new Set(owned.flatMap((m) => m.candidates))].sort())
    return {
      candidates,
      emit(context) {
        const current = plan
        if (!current) throw new Error('Owner caller plan has already been emitted or disposed')
        plan = undefined
        try {
          context.requireCandidates([...candidates])
          return {
            ...current(context),
            scope: 'explicit-collected-compiler-preview',
            contextFingerprint: context.fingerprint,
          }
        } finally {
          dispose()
        }
      },
      dispose,
    }
  } catch (error) {
    dispose()
    throw error
  }
}

function collectOwnerLiteralCallers(
  source: string,
  options: OwnerCallerOptions,
  prepare: (
    input: string,
    shape: OwnerShape,
    stateSlot: boolean,
  ) => (context?: PreparedTailwindContext) => OwnerCarrierAssessment,
): (context?: PreparedTailwindContext) => OwnerCallerPreview {
  if (options.target !== undefined && !['native', 'web'].includes(options.target))
    throw new Error('Unsupported owner caller target')
  const web = options.target === 'web'
  const shadow = parseOwnerContractShadow(options.shadow)
  if (shadow.contracts.length !== 1) throw new Error('Select exactly one shadow owner contribution')
  const contract = shadow.contracts[0]!
  const imported = typeof options.imported === 'string' ? [options.imported] : [...options.imported]
  if (!imported.length || imported.length > 8 || new Set(imported).size !== imported.length)
    throw new Error('OWNER_CALLER_ALIAS_BUDGET_OR_DUPLICATE')
  const result: OwnerCallerPreview = {
    scope: 'explicit-direct-compiler-preview',
    code: source,
    ...(web && { css: '' }),
    edits: [],
    diagnostics: [],
    findings: [],
  }
  // A single-platform contract has no host or carrier on the absent platform.
  // Skip without parsing, emitting dead CSS, or fabricating a host.
  if (
    (web && contract.abi.webClassProp === null) ||
    (!web && contract.abi.nativePreparedProp === null)
  )
    return () => result
  const targets = imported.map((name) => ({
    source: options.source,
    imported: name,
    classProp: contract.classProp,
    ...(contract.abi.nativePreparedProp && { preparedProp: contract.abi.nativePreparedProp }),
  }))
  const inspection = inspectOwnerClassSlots(source, targets, options.sourceFile)
  result.diagnostics = inspection.diagnostics
  if (result.diagnostics.length) return () => result
  const partial = !web ? contract.abi.nativePartial : undefined
  const partialSites = partial
    ? inspectOwnerClassSlots(
        source,
        targets.map((target) => ({ ...target, preparedProp: partial.prop })),
        options.sourceFile,
      )
    : undefined
  if (partialSites?.diagnostics.length) {
    result.diagnostics = partialSites.diagnostics
    return () => result
  }
  const partialByStart = new Map(partialSites?.sites.map((site) => [site.spanStart, site]))
  /** The class value to compile for a site, as source, or why there is none. */
  const assess = (site: OwnerSlotSite): { value: string } | { reason: string } => {
    // There the plan is a prop of its own, and the spread's class would reach
    // the component beside it.
    if (!web && site.afterSpread) return { reason: site.reason ?? 'spread' }
    // A plan on React Native is a module constant, with no place for the
    // values a list takes where it is written. `nativeCallerMarks` is for those.
    if (web && site.list !== undefined) return { value: site.list }
    if (site.reason || site.classes == null) return { reason: site.reason ?? 'nonliteral' }
    return { value: JSON.stringify(site.classes) }
  }

  // Deduplicate before suspension, not after lowering. The modules hold the
  // compiler/theme snapshot and actual candidates, never just a lexical guess.
  const collected = new Map<string, { shape: OwnerShape; emit: ReturnType<typeof prepare> }[]>()
  for (const site of inspection.sites) {
    const assessed = assess(site)
    if ('reason' in assessed || collected.has(assessed.value)) continue
    const { value } = assessed
    collected.set(
      value,
      contract.shapes.map((shape) => ({
        shape,
        emit: prepare(
          // The list comes first, so that the names made from its offsets are
          // the same on every shape.
          `export function Plan(){return <Owner className={${value}}/>}
import {${syntheticPrimitiveFor(shape, web)} as Owner} from '@hozo/primitives'
import {cx as ${CLOSED_LIST_JOIN}} from '@hozo/core'`,
          shape,
          Boolean(contract.state),
        ),
      })),
    )
  }

  return (context) => {
    let serial = 0
    const prefix = options.planPrefix ?? ''
    const fresh = (stem: string) => {
      while (true) {
        const name = `__hozoOwner${prefix}${stem}${serial++}`
        // Conservative source-wide exclusion also protects references injected
        // inside a nested scope, not merely the module's top-level bindings.
        if (!source.includes(name)) return name
      }
    }
    const sheet = fresh('StyleSheet')
    const declarations: string[] = []
    const plans = new Map<string, { name?: string; notes: string[]; partial?: true }>()
    const nativePlan = (
      carrier: Extract<NonNullable<OwnerCarrierAssessment['carrier']>, { target: 'native' }>,
    ) => {
      const name = fresh('Plan')
      declarations.push(
        `const ${name} = ((hozoStyles) => ${carrier.ownerStyle.callback ? `(${carrier.ownerStyle.expression})` : `() => (${carrier.ownerStyle.expression})`})(${sheet}.create(${carrier.styles}));`,
      )
      return name
    }
    const edits: { start: number; end: number; value: string }[] = []
    for (const site of inspection.sites) {
      const finding: OwnerCallerPreview['findings'][number] = {
        spanStart: site.spanStart,
        spanEnd: site.spanEnd,
        disposition: 'retained',
        notes: [],
      }
      result.findings.push(finding)
      const assessed = assess(site)
      if ('reason' in assessed) {
        finding.reason = assessed.reason
        continue
      }
      const { value } = assessed
      if (partial) {
        const checked = partialByStart.get(site.spanStart)
        if (
          !checked ||
          checked.reason ||
          checked.spanEnd !== site.spanEnd ||
          checked.classes !== site.classes
        ) {
          finding.reason = checked?.reason ?? 'partial-site-unassessed'
          continue
        }
      }
      let plan = plans.get(value)
      if (!plan) {
        const shapes = collected.get(value)!
        const prepared = shapes.map(({ emit }) => emit(context))
        const first = prepared[0]?.carrier
        const equivalent =
          !!first &&
          prepared.every((p) => !!p.carrier && JSON.stringify(p.carrier) === JSON.stringify(first))
        const notes = prepared.flatMap((p) => p.notes)
        if (equivalent) {
          if (first.target === 'web') {
            // Use the existing namespacer, with a disjoint owner-plan scope.
            // Content/CSS identity is portable across checkouts and separates
            // same-source recipes under different themes or output policies.
            const scope = `owner-${createHash('sha256')
              .update(JSON.stringify([contract.owner, source, first.css]))
              .digest('hex')
              .slice(0, 16)}`
            const index = plans.size
            // A condition's class is named by its offset in the list, and two
            // lists of one component may meet on an element.
            const own = (text: string) =>
              namespaceHozoClasses(text, index, scope).replace(
                /\bhozo-cond-(?=\d)/g,
                `hozo-${scope}-r${index}-cond-`,
              )
            result.css! += own(first.css)
            const name = own(first.className)
            plan = { name: first.expression ? name : JSON.stringify(name), notes }
          } else {
            plan = { name: nativePlan(first), notes }
          }
        } else {
          plan = {
            notes: [
              ...notes,
              'Every declared shape must have the same assessed carrier with matching declared inputs/destination; undeclared shapes remain state-independent.',
            ],
          }
          const interactive =
            partial && options.experimentalNativePartial
              ? prepared[shapes.findIndex(({ shape }) => shape.id === partial.shape)]?.carrier
              : undefined
          if (interactive?.target === 'native' && interactive.ownerStyle.callback)
            plan = { name: nativePlan(interactive), notes, partial: true }
        }
        plans.set(value, plan)
      }
      finding.notes = plan.notes
      if (plan.name === undefined) {
        finding.reason = 'shape-unassessed'
        continue
      }
      finding.disposition = plan.partial
        ? 'prepared-partial'
        : site.classes == null
          ? 'prepared-mixed'
          : 'prepared-literal'
      if (plan.partial) {
        edits.push({
          start: site.spanEnd,
          end: site.spanEnd,
          value: ` ${partial!.prop}={${plan.name}}`,
        })
        continue
      }
      edits.push({
        start: site.spanStart,
        end: site.spanEnd,
        value: `${web ? contract.abi.webClassProp : contract.abi.nativePreparedProp}={${plan.name}}`,
      })
    }
    if (!edits.length) return result
    let modulePrelude: (typeof edits)[number] | undefined
    if (!web) {
      modulePrelude = {
        start: inspection.insertionOffset,
        end: inspection.insertionOffset,
        value: `\nimport {StyleSheet as ${sheet}} from 'react-native';\n${declarations.join('\n')}\n`,
      }
      edits.push(modulePrelude)
    }
    for (const edit of edits.sort((a, b) => b.start - a.start))
      result.code = result.code.slice(0, edit.start) + edit.value + result.code.slice(edit.end)
    result.edits = edits.map(({ start, end, value }) => ({
      spanStart: start,
      spanEnd: end,
      replacement: value,
    }))
    if (modulePrelude) result.modulePrelude = result.edits[edits.indexOf(modulePrelude)]!
    return result
  }
}

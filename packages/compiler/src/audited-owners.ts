// Default routing for audited package owner contracts (RFC 010 / decision 012).
// Reuses the shared caller planner and SourceProvenance rather than adding a
// second parser or rewriting generated JSX.
import { AUDITED_OWNER_CONTRACTS, type AuditedOwnerContract } from './audited-owner-contracts.ts'
import {
  type Compiler,
  inspectOwnerClassSlots,
  type OwnerSlotBinding,
  type PreparedModule,
  type PreparedTailwindContext,
} from './index.ts'
import { type LoweredModule, runtimeImportOnlyModule } from './lower.ts'
import {
  type OwnerCallerPreview,
  prepareOwnerLiteralCallers,
  previewOwnerLiteralCallers,
} from './owner-caller-plan.ts'
import { parseOwnerContractShadow } from './owner-contract.ts'
import type { SourceEdit, SourceProvenance } from './source-provenance.ts'

export type AuditedOwnerPreview = OwnerCallerPreview & {
  /** Whether any declared shape on the matched owner contract carries interactive events. */
  interactive?: boolean
}

// The same owner name can describe different hosts in two installed versions.
const interactiveByContract = new WeakMap<AuditedOwnerContract, boolean>()

function contractHasInteractiveShape(contract: AuditedOwnerContract): boolean {
  let interactive = interactiveByContract.get(contract)
  if (interactive === undefined) {
    interactive = parseOwnerContractShadow(contract.shadow).contracts.some((entry) =>
      entry.shapes.some((shape) => shape.events.length > 0),
    )
    interactiveByContract.set(contract, interactive)
  }
  return interactive
}

export function matchingAuditedOwners(
  source: string,
  contracts: readonly AuditedOwnerContract[] = AUDITED_OWNER_CONTRACTS,
): readonly AuditedOwnerContract[] {
  return contracts.filter(
    (contract) =>
      source.includes(contract.package) && contract.exports.some((name) => source.includes(name)),
  )
}

export function previewAuditedOwnerBatch(
  source: string,
  compiler: Compiler,
  target: 'web' | 'native',
  sourceFile?: string,
  selected?: readonly AuditedOwnerContract[],
): AuditedOwnerPreview[] {
  const contracts = matchingAuditedOwners(source, selected)
  if (!contracts.length) return []
  return contracts.map((contract, index) => ({
    ...previewOwnerLiteralCallers(source, compiler, {
      target,
      source: contract.package,
      imported: contract.exports,
      shadow: contract.shadow,
      sourceFile,
      planPrefix: `${index}_`,
    }),
    interactive: contractHasInteractiveShape(contract),
  }))
}

export function prepareAuditedOwnerBatch(
  source: string,
  compiler: Compiler,
  target: 'web' | 'native',
  sourceFile?: string,
  selected?: readonly AuditedOwnerContract[],
): PreparedModule<AuditedOwnerPreview[]> | undefined {
  const contracts = matchingAuditedOwners(source, selected)
  if (!contracts.length) return undefined
  const prepared: { module: PreparedModule<OwnerCallerPreview>; interactive: boolean }[] = []
  const dispose = () => {
    for (const entry of prepared.splice(0)) entry.module.dispose()
  }
  try {
    for (let index = 0; index < contracts.length; index++) {
      const contract = contracts[index]!
      prepared.push({
        module: prepareOwnerLiteralCallers(source, compiler, {
          target,
          source: contract.package,
          imported: contract.exports,
          shadow: contract.shadow,
          sourceFile,
          planPrefix: `${index}_`,
        }),
        interactive: contractHasInteractiveShape(contract),
      })
    }
  } catch (error) {
    dispose()
    throw error
  }
  const candidates = Object.freeze(
    [...new Set(prepared.flatMap((m) => m.module.candidates))].sort(),
  )
  let active = true
  return {
    candidates,
    emit(context: PreparedTailwindContext) {
      if (!active) throw new Error('Audited owner batch has already been emitted or disposed')
      active = false
      try {
        return prepared.map((entry) => ({
          ...entry.module.emit(context),
          interactive: entry.interactive,
        }))
      } finally {
        dispose()
      }
    },
    dispose() {
      if (!active) return
      active = false
      dispose()
    },
  }
}

/** The most class props the parser looks for in one pass. */
const MARK_TARGETS = 64

/**
 * React Native orders a class string where it resolves it, so a list that
 * joins a component's own classes and its caller's needs no plan there. It
 * needs to say where the caller's begin (#3090), and this finds the places.
 */
export function nativeCallerMarks(
  source: string,
  sourceFile?: string,
  selected?: readonly AuditedOwnerContract[],
): SourceEdit[] {
  const targets = new Map<string, OwnerSlotBinding>()
  for (const contract of matchingAuditedOwners(source, selected)) {
    const { classProp, shapes } = parseOwnerContractShadow(contract.shadow).contracts[0]!
    if (shapes.every((shape) => shape.nativeHost === null)) continue
    for (const imported of contract.exports)
      targets.set(JSON.stringify([contract.package, imported, classProp]), {
        source: contract.package,
        imported,
        classProp,
      })
  }
  const all = [...targets.values()]
  const marks: SourceEdit[] = []
  for (let start = 0; start < all.length; start += MARK_TARGETS) {
    const { sites } = inspectOwnerClassSlots(
      source,
      all.slice(start, start + MARK_TARGETS),
      sourceFile,
    )
    for (const { callerMark } of sites)
      if (callerMark)
        marks.push({
          spanStart: callerMark.at,
          spanEnd: callerMark.at,
          replacement: callerMark.text,
        })
  }
  return marks
}

export function applyWebOwnerPreviews(
  source: string,
  id: string,
  file: string,
  lowered: LoweredModule | undefined,
  provenance: SourceProvenance,
  previews: readonly AuditedOwnerPreview[],
): LoweredModule | undefined {
  const output = lowered?.code ?? source
  const edits: SourceEdit[] = []
  let css = ''
  let interactive = false
  for (const preview of previews) {
    if (!preview.edits.length) continue
    for (const edit of preview.edits) {
      const range = provenance.emitted(output, edit.spanStart, edit.spanEnd)
      if (!range) return lowered
      edits.push({ ...range, replacement: edit.replacement })
    }
    if (preview.interactive) interactive = true
    css += preview.css ?? ''
  }
  if (!edits.length) return lowered
  const ascending = edits.sort((a, b) => a.spanStart - b.spanStart)
  if (ascending.some((edit, index) => index > 0 && edit.spanStart < ascending[index - 1]!.spanEnd))
    return lowered
  let code = output
  for (const edit of ascending.reverse())
    code = code.slice(0, edit.spanStart) + edit.replacement + code.slice(edit.spanEnd)
  const base = lowered ?? runtimeImportOnlyModule(source, id, file)
  return {
    ...base,
    code,
    // Rewriting a purely static CSS-only slot (events: []) emits no client script,
    // so it must not pull a static SSR/Astro module across a client boundary.
    needsClientBoundary: base.needsClientBoundary || interactive,
    css: base.css + css,
  }
}

/** The plans' edits in the final output: all of them, or none. */
function nativePlanEdits(
  source: string,
  output: string,
  provenance: SourceProvenance,
  previews: readonly OwnerCallerPreview[],
): SourceEdit[] {
  const preludes = new Map<number, string>()
  const edits: SourceEdit[] = []
  for (const preview of previews) {
    if (!preview.edits.length) continue
    const prelude = preview.modulePrelude
    if (!prelude || !preview.edits.includes(prelude) || prelude.spanStart !== prelude.spanEnd)
      return []
    preludes.set(prelude.spanStart, (preludes.get(prelude.spanStart) ?? '') + prelude.replacement)
    for (const edit of preview.edits) {
      if (edit === prelude) continue
      const range =
        edit.spanStart === edit.spanEnd
          ? provenance.emittedInsertion(output, edit.spanStart)
          : provenance.emitted(output, edit.spanStart, edit.spanEnd)
      if (!range) return []
      edits.push({ ...range, replacement: edit.replacement })
    }
  }
  for (const [offset, replacement] of preludes) {
    const range =
      offset === 0 && !source.startsWith('#!')
        ? { spanStart: 0, spanEnd: 0 }
        : provenance.emittedInsertion(output, offset)
    if (!range) return []
    edits.push({ ...range, replacement })
  }
  return edits
}

export function composeNativeOwnerPreviews(
  source: string,
  ordinary: string | null,
  provenance: SourceProvenance,
  previews: readonly OwnerCallerPreview[],
  marks: readonly SourceEdit[],
  observe?: (source: string, edits: readonly SourceEdit[]) => void,
): string | null {
  const output = ordinary ?? source
  if (!provenance.matches(output)) return ordinary
  const edits = nativePlanEdits(source, output, provenance, previews)
  // Each mark holds alone. A list whose place is lost is ordered as it was.
  for (const mark of marks) {
    const range = provenance.emittedInsertion(output, mark.spanStart)
    if (range) edits.push({ ...range, replacement: mark.replacement })
  }
  if (!edits.length) return ordinary
  edits.sort((a, b) => a.spanStart - b.spanStart || a.spanEnd - b.spanEnd)
  if (
    edits.some(
      (edit, index) =>
        index > 0 &&
        (edit.spanStart < edits[index - 1]!.spanEnd ||
          edit.spanStart === edits[index - 1]!.spanStart),
    )
  )
    return ordinary
  observe?.(output, edits)
  let code = output
  for (const edit of edits.reverse())
    code = code.slice(0, edit.spanStart) + edit.replacement + code.slice(edit.spanEnd)
  return code
}

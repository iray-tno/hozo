// The part of "run a source file through Hozo" that has nothing to do with
// any one bundler.
//
// It lived inside `@hozo/vite`'s `transform` until Next.js needed the same
// hundred lines. What is actually bundler-specific turns out to be small --
// where diagnostics go, when files are written, how a companion stylesheet
// is referenced -- and everything else is the same work: compile the
// module, splice each component back at the span the Rust side reported,
// namespace the class names so two components in one file can't collide,
// and decide whether the `@hozo/core` import may go.
//
// Splitting it here rather than having Next import the Vite plugin keeps
// the dependency honest: a Next.js project has no Vite in it.

import { createRequire } from 'node:module'
import path from 'node:path'
import type { AuditedOwnerContract } from './audited-owner-contracts.ts'
import {
  applyWebOwnerPreviews,
  matchingAuditedOwners,
  prepareAuditedOwnerBatch,
  previewAuditedOwnerBatch,
} from './audited-owners.ts'
import { lowerCanvasPaints } from './canvas.ts'
import { namespaceHozoClasses } from './class-namespace.ts'
import { GENERATED_ABI } from './generated-abi.ts'
import type {
  CompileDiagnostic,
  CompiledComponent,
  CompiledNativeModule,
  CompileOptions,
  Compiler,
  PreparedModule,
  PreparedTailwindContext,
  ReactNativeImportSpecifier,
  StylexExternalBinding,
  TopLevelBinding,
} from './index.ts'
import { inspectOwnerClassSlots, reactNativeImports, topLevelBindingDetails } from './index.ts'
import { semanticModuleEligible, type UnloweredReactNativeJsxPolicy } from './project.ts'
import { type SourceCopy, type SourceEdit, SourceProvenance } from './source-provenance.ts'
import type { StylexModuleCache } from './stylex-project.ts'
import type { TailwindModuleAttempt } from './tailwind-session.ts'

export {
  composeNativeOwnerPreviews,
  matchingAuditedOwners,
  nativeCallerMarks,
  prepareAuditedOwnerBatch,
  previewAuditedOwnerBatch,
} from './audited-owners.ts'
export { namespaceHozoClasses } from './class-namespace.ts'
export { prepareOwnerLowerModule } from './owner-caller-lower.ts'
export type { UnloweredReactNativeJsxPolicy } from './project.ts'
/** @internal Exact lowering edits for adapter composition, never generated-text diffing. */
export { type SourceEdit, SourceProvenance } from './source-provenance.ts'

/**
 * Every module compiled output can import, for a bundler that has to know
 * them before it has seen any output: Vite's dependency scan reads the
 * untransformed source, where none of these appear (#1698).
 */
export const GENERATED_SPECIFIERS: readonly string[] = [
  ...new Set(Object.values(GENERATED_ABI)),
].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))

/**
 * Render the imports compiled output needs, one statement per leaf module.
 *
 * The table is generated from the leaf modules themselves
 * (`scripts/generated-abi.mjs`), so a name is importable exactly when some
 * owner's `src/generated/` exports it. An unknown name throws rather than
 * falling back to a package: a fallback is how an import the application
 * cannot resolve reaches its source without anyone noticing.
 */
export function generatedRuntimeImports(names: readonly string[]): string {
  const bySpecifier = new Map<string, string[]>()
  for (const name of names) {
    const specifier = GENERATED_ABI[name]
    if (specifier === undefined) {
      throw new Error(
        `[hozo] compiled output needs ${name}, which no package's src/generated exports -- ` +
          `add a leaf module and run node scripts/generated-abi.mjs`,
      )
    }
    const bound = bySpecifier.get(specifier) ?? []
    if (!bound.includes(name)) bound.push(name)
    bySpecifier.set(specifier, bound)
  }
  return (
    [...bySpecifier]
      // Code-point order, not `localeCompare`: output must not depend on the
      // locale of the machine that compiled it, or two builds of one source
      // stop being byte-identical.
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([specifier, bound]) => `import { ${bound.join(', ')} } from '${specifier}'\n`)
      .join('')
  )
}

const HOZO_AUTHORING_PACKAGES = new Set([
  '@hozo/core',
  '@hozo/patterns',
  '@hozo/primitives',
  '@hozo/rn-compat',
  '@hozo/semantics',
  '@hozo/svg',
  '@hozo/typography',
])

/**
 * Generated runtime hosts whose implementation differs from the uncompiled
 * authoring component in `@hozo/primitives` / `@hozo/core`. Stripping an
 * author's alias (`View as HozoView`) is safe only when no unlowered code
 * outside lowered JSX still references that alias.
 */
const FOUNDATION_HOST_IMPORTS = new Set([
  'HozoLink',
  'HozoPressable',
  'HozoText',
  'HozoTextInput',
  'HozoView',
])

/**
 * Whether an import specifier `{ imported as runtimeName } from source` names
 * the same Hozo runtime component that `GENERATED_ABI[runtimeName]` provides.
 */
export function isMatchingHozoRuntimeImport(
  runtimeName: string,
  source: string,
  imported: string,
): boolean {
  if (!HOZO_AUTHORING_PACKAGES.has(source)) return false
  if (imported === runtimeName) return true
  return runtimeName.startsWith('Hozo') && imported === runtimeName.slice(4)
}

function identifierUsedIn(text: string, name: string): boolean {
  return new RegExp(`(?<![\\w$])${name.replaceAll('$', '\\$')}(?![\\w$])`).test(text)
}

function runtimeCollisionError(
  file: string,
  colliding: readonly { name: string; binding: TopLevelBinding }[],
): Error {
  const first = colliding[0]!
  const { name, binding } = first
  const others =
    colliding.length > 1
      ? ` (also ${colliding
          .slice(1)
          .map((entry) => entry.name)
          .join(', ')})`
      : ''
  const target = GENERATED_ABI[name] ?? 'a generated module'
  const short = name.replace(/^Hozo/, '')
  if (binding.kind === 'import') {
    const fromSource = binding.source ? ` from '${binding.source}'` : ''
    return new Error(
      `[hozo] ${file}: RUNTIME_IMPORT_COLLISION: this module binds \`${name}\` via an import` +
        `${fromSource}${others}, and the compiled output imports a runtime component under that ` +
        `name (${target}), so the two would collide. Rename this import binding (for example, ` +
        `\`import { … as Local${short} }${fromSource}\`) so the generated runtime import can ` +
        `take \`${name}\`. (#670, #2573)`,
    )
  }
  return new Error(
    `[hozo] ${file}: RUNTIME_IMPORT_COLLISION: this module binds \`${name}\`${others}, and the ` +
      `compiled output imports a runtime component under that name (${target}), ` +
      `so the two would collide. Declare your component under another name and export it as ` +
      `\`${name}\`: \`function Styled${short}(…) {…}\` and ` +
      `\`export { Styled${short} as ${name} }\`. An export alias binds nothing, ` +
      `so the import can take the name. (#670)`,
  )
}

/**
 * Reconciles generated runtime imports against the module's existing top-level
 * bindings (#670, #2573).
 *
 * - If a binding already imports the exact generated leaf (`GENERATED_ABI[name]`),
 *   it is reused as-is.
 * - If a binding is a named Hozo authoring import of the same component
 *   (e.g. `import { CommandPalette as HozoCommandPalette } from '@hozo/core'`),
 *   that superseded specifier is stripped from the authoring import so the
 *   generated leaf import can take the name cleanly without colliding.
 * - Any other top-level binding (a local declaration or an unrelated import)
 *   fails with `RUNTIME_IMPORT_COLLISION` and advice tailored to its kind.
 */
export function reconcileRuntimeImports(
  code: string,
  names: readonly string[],
  file: string,
  unloweredCode?: string,
): { code: string; importsToAdd: string[]; edits: SourceEdit[] } {
  if (names.length === 0) return { code, importsToAdd: [], edits: [] }
  const report = topLevelBindingDetails(code)
  const bindingsByName = new Map<string, TopLevelBinding[]>()
  for (const binding of report.bindings) {
    const list = bindingsByName.get(binding.name) ?? []
    list.push(binding)
    bindingsByName.set(binding.name, list)
  }

  const importsToAdd: string[] = []
  const stripByImportIndex = new Map<number, Set<string>>()
  const colliding: { name: string; binding: TopLevelBinding }[] = []

  for (const name of names) {
    const matches = bindingsByName.get(name)
    if (!matches || matches.length === 0) {
      importsToAdd.push(name)
      continue
    }
    // Any local declaration under this name is always a true collision (#670).
    const declaration = matches.find((entry) => entry.kind === 'declaration')
    if (declaration) {
      colliding.push({ name, binding: declaration })
      continue
    }
    // Multiple imports binding the same local name is already invalid JS.
    if (matches.length > 1) {
      colliding.push({ name, binding: matches[0]! })
      continue
    }
    const binding = matches[0]!
    const targetSpecifier = GENERATED_ABI[name]
    if (
      targetSpecifier !== undefined &&
      binding.source === targetSpecifier &&
      binding.imported === name
    ) {
      // Already imports the exact generated leaf under the exact name.
      continue
    }
    const importIndex = report.imports.findIndex(
      (decl) =>
        !decl.hasAttributes &&
        decl.specifiers.some(
          (spec) =>
            !spec.typeOnly &&
            spec.kind === 'named' &&
            spec.local === name &&
            isMatchingHozoRuntimeImport(name, decl.source, spec.imported),
        ),
    )
    if (importIndex >= 0) {
      if (FOUNDATION_HOST_IMPORTS.has(name) && unloweredCode !== undefined) {
        const unloweredImports = topLevelBindingDetails(unloweredCode).imports
        let rest = unloweredCode
        for (const uDecl of [...unloweredImports].sort((a, b) => b.spanStart - a.spanStart)) {
          rest = rest.slice(0, uDecl.spanStart) + rest.slice(uDecl.spanEnd)
        }
        if (identifierUsedIn(rest, name)) {
          colliding.push({ name, binding })
          continue
        }
      }
      const stripSet = stripByImportIndex.get(importIndex) ?? new Set<string>()
      stripSet.add(name)
      stripByImportIndex.set(importIndex, stripSet)
      importsToAdd.push(name)
      continue
    }
    colliding.push({ name, binding })
  }

  if (colliding.length > 0) {
    throw runtimeCollisionError(file, colliding)
  }

  if (stripByImportIndex.size === 0) {
    return { code, importsToAdd, edits: [] }
  }

  let next = code
  const edits: SourceEdit[] = []
  const indices = [...stripByImportIndex.keys()].sort((a, b) => b - a)
  for (const importIndex of indices) {
    const decl = report.imports[importIndex]!
    const toStrip = stripByImportIndex.get(importIndex)!
    const remaining = decl.specifiers.filter(
      (spec) => spec.typeOnly || spec.kind !== 'named' || !toStrip.has(spec.local),
    )
    const raw = (spec: { spanStart: number; spanEnd: number }) =>
      code.slice(spec.spanStart, spec.spanEnd)
    const comments = decl.comments.map(raw).join('\n')
    let spanEnd = decl.spanEnd
    let replacement: string
    if (remaining.length === 0) {
      if (code[spanEnd] === '\r' && code[spanEnd + 1] === '\n') spanEnd += 2
      else if (code[spanEnd] === '\n') spanEnd += 1
      replacement = comments ? `${comments}\n` : ''
    } else {
      const named = remaining.filter((spec) => spec.kind === 'named')
      const others = remaining.filter((spec) => spec.kind !== 'named')
      const parts = [
        ...others.map(raw),
        ...(named.length > 0 ? [`{ ${named.map(raw).join(', ')} }`] : []),
      ]
      const hadSemicolon = code.slice(decl.sourceEnd, decl.spanEnd).includes(';')
      replacement = `${comments ? `${comments}\n` : ''}import ${parts.join(', ')} from ${code.slice(decl.sourceStart, decl.sourceEnd)}${hadSemicolon ? ';' : ''}`
    }
    next = next.slice(0, decl.spanStart) + replacement + next.slice(spanEnd)
    edits.push({ spanStart: decl.spanStart, spanEnd, replacement })
  }

  return { code: next, importsToAdd, edits }
}

/**
 * Refuses a module that already binds a name lowering is about to import.
 *
 * `generatedRuntimeImports` prepends `import { HozoDialog } from …` for the
 * components the output renders by fixed names, and a module that declares
 * its own `HozoDialog` then declares it twice. Left alone, the bundler
 * rejects the *generated* line -- "Identifier `HozoDialog` has already been
 * declared", pointing at code the author never wrote (#670). Dropping the
 * import instead would be worse: the emitted `<HozoDialog>` would resolve to
 * the author's component, which in the issue's repro renders the dialog that
 * renders itself.
 */
export function assertRuntimeImportsUnbound(
  code: string,
  names: readonly string[],
  file: string,
): void {
  if (names.length === 0) return
  const report = topLevelBindingDetails(code)
  const bindingsByName = new Map<string, TopLevelBinding>()
  for (const binding of report.bindings) {
    const existing = bindingsByName.get(binding.name)
    if (!existing || binding.kind === 'declaration') {
      bindingsByName.set(binding.name, binding)
    }
  }
  const colliding: { name: string; binding: TopLevelBinding }[] = []
  for (const name of names) {
    const binding = bindingsByName.get(name)
    if (binding) colliding.push({ name, binding })
  }
  if (colliding.length === 0) return
  throw runtimeCollisionError(file, colliding)
}

const HOZO_AUTHORING_IMPORT_RE =
  /import\s*\{[^}]*\}\s*from\s*['"](?:@hozo\/core|@hozo\/patterns|@hozo\/primitives|@hozo\/semantics|@hozo\/svg|@hozo\/typography)['"]\s*;?\s*\n?/g

/** React Native value exports whose Web contract Hozo owns when checking unlowered JSX. */
const RN_OWNED_RUNTIME_EXPORTS = new Set([
  'AccessibilityInfo',
  'Dimensions',
  'Keyboard',
  'PanResponder',
  'Platform',
  'StyleSheet',
  'useColorScheme',
  'useWindowDimensions',
])
const RN_OWNED_COMPONENT_EXPORTS = new Set(['Pressable', 'TextInput'])

export interface ReactNativeImportDecision {
  imported: string
  local: string
  typeOnly: boolean
  /** Coordinates in the input attached to the observer event, not necessarily authored input. */
  spanStart: number
  spanEnd: number
  disposition: 'rewritten-to-hozo' | 'retained-react-native' | 'type-only'
  replacement?: '@hozo/core' | '@hozo/rn-compat'
  reason: string
}

/**
 * Moves supported value imports out of `react-native` before a Web bundler
 * aliases that package to RNW. Types and unknown values stay on the original
 * declaration; TypeScript/Babel removes type-only specifiers later.
 *
 * This deliberately handles named imports only. A namespace import can read
 * any React Native API dynamically, so splitting it would make an unsafe
 * promise about the whole namespace.
 */
function rehomeReactNativeImports(
  code: string,
  owned: ReadonlySet<string>,
  destination: '@hozo/core' | '@hozo/rn-compat',
  file?: string,
  observe?: (decisions: ReactNativeImportDecision[], edits: SourceEdit[]) => void,
): string {
  // A module string can spell react-native with escapes. The keyword itself
  // cannot be escaped, so import-free text needs no structural parse.
  if (!code.includes('import')) return code
  const escaped = code.includes('\\')
  if (!escaped && !code.includes('react-native')) return code
  // Ordinary builds need a parse only when this pass could move something.
  // Analysis observers also request retained decisions, so cannot take that
  // shortcut. Any escape disables the name gate: imported names can escape too.
  if (!observe && !escaped && ![...owned].some((name) => code.includes(name))) return code
  const parsed = reactNativeImports(code, file)
  if (parsed.diagnostics.length > 0) {
    throw new Error(`RN_IMPORT_PARSE_FAILED: ${parsed.diagnostics[0]!.message}`)
  }
  let next = code
  const decisions: ReactNativeImportDecision[] = []
  const edits: SourceEdit[] = []
  // Only this loop both changes imports and records that change. Audit does
  // not repeat the ownership table, or predict a rewrite from import spelling.
  for (const declaration of [...parsed.declarations].reverse()) {
    const moved: ReactNativeImportSpecifier[] = []
    const remaining: ReactNativeImportSpecifier[] = []
    for (const specifier of declaration.specifiers) {
      const move =
        !specifier.typeOnly &&
        specifier.kind === 'named' &&
        !declaration.hasAttributes &&
        owned.has(specifier.imported)
      if (move) moved.push(specifier)
      else remaining.push(specifier)
      decisions.push({
        imported: specifier.imported,
        local: specifier.local,
        typeOnly: specifier.typeOnly,
        spanStart: specifier.spanStart,
        spanEnd: specifier.spanEnd,
        disposition: specifier.typeOnly
          ? 'type-only'
          : move
            ? 'rewritten-to-hozo'
            : 'retained-react-native',
        ...(move ? { replacement: destination } : {}),
        reason: specifier.typeOnly
          ? 'Explicit type import; no value import rewritten.'
          : declaration.hasAttributes
            ? 'Import attributes are not split.'
            : specifier.kind !== 'named'
              ? 'Default and namespace imports are not split.'
              : move
                ? 'Value import moved by the Web lowerer.'
                : 'Not owned by this import rewrite stage.',
      })
    }
    if (moved.length === 0) continue
    const raw = (specifier: ReactNativeImportSpecifier) =>
      code.slice(specifier.spanStart, specifier.spanEnd)
    const named = remaining.filter((specifier) => specifier.kind === 'named')
    const others = remaining.filter((specifier) => specifier.kind !== 'named')
    const parts = [
      ...others.map(raw),
      ...(named.length > 0 ? [`{ ${named.map(raw).join(', ')} }`] : []),
    ]
    const original =
      parts.length > 0
        ? `import ${parts.join(', ')} from ${code.slice(declaration.sourceStart, declaration.sourceEnd)}\n`
        : ''
    const comments = declaration.comments
      .map((span) => code.slice(span.spanStart, span.spanEnd))
      .join('\n')
    const replacement = `${comments ? `${comments}\n` : ''}${original}import { ${moved.map(raw).join(', ')} } from '${destination}'\n`
    next = next.slice(0, declaration.spanStart) + replacement + next.slice(declaration.spanEnd)
    if (observe)
      edits.push({ spanStart: declaration.spanStart, spanEnd: declaration.spanEnd, replacement })
  }
  observe?.(decisions, edits)
  return next
}

export function rehomeReactNativeRuntimeImports(code: string, file?: string): string {
  return rehomeReactNativeImports(code, RN_OWNED_RUNTIME_EXPORTS, '@hozo/rn-compat', file)
}

/**
 * The runtime-API move as source edits, for `migration-audit --fix` (#1053).
 *
 * The same pass the Web build runs, observed rather than repeated, so the
 * codemod cannot drift from what the build does. Only the runtime half:
 * `@hozo/rn-compat` re-exports React Native's own objects under its
 * `react-native` condition, so the move written to source changes nothing
 * on Native. The component half is left out, because `@hozo/core`'s
 * `Pressable` and `TextInput` are Hozo's own components on Native, not
 * React Native's. Edit spans are offsets into `code`.
 */
export function reactNativeImportFix(
  code: string,
  file?: string,
): { code: string; edits: SourceEdit[]; decisions: ReactNativeImportDecision[] } {
  let observed: { edits: SourceEdit[]; decisions: ReactNativeImportDecision[] } = {
    edits: [],
    decisions: [],
  }
  const next = rehomeReactNativeImports(
    code,
    RN_OWNED_RUNTIME_EXPORTS,
    '@hozo/rn-compat',
    file,
    (decisions, edits) => {
      observed = { decisions, edits }
    },
  )
  return { code: next, ...observed }
}

export function rehomeReactNativeComponentImports(code: string, file?: string): string {
  // `@hozo/core` rather than the owner, for the reason compiled imports go
  // through it: the application declared core, not `@hozo/primitives`.
  return rehomeReactNativeImports(code, RN_OWNED_COMPONENT_EXPORTS, '@hozo/core', file)
}

/** @deprecated Alias for internal backward-compat if needed */
export const lowerRnwFreeRuntimeImports = rehomeReactNativeRuntimeImports

/**
 * The names `@hozo/core`, `@hozo/semantics`, and `@hozo/typography` export. A lowered element never mentions these
 * (it becomes `div`/`span`/`button`), so one surviving in the output came
 * through `Child::Verbatim` -- something the compiler carried rather than
 * understood.
 */
const HOZO_PRIMITIVES = [
  'View',
  'Text',
  'Paragraph',
  'Heading',
  'Section',
  'Article',
  'Nav',
  'Main',
  'Header',
  'Footer',
  'Aside',
  'Search',
  'Figure',
  'Figcaption',
  'Time',
  'Address',
  'List',
  'ListItem',
  'Pressable',
  'Button',
  'Link',
  'TextInput',
  'Dialog',
  'Image',
  'ScrollView',
  'FlatList',
  'Strong',
  'Emphasis',
  'Underline',
  'Strikethrough',
  'Sub',
  'Sup',
  'Code',
  'Preformatted',
  'Small',
  'Mark',
  'NoBreak',
  'Ruby',
  'RubyText',
] as const

/**
 * Whether any Hozo primitive name is still mentioned after lowering.
 *
 * This decides whether the `@hozo/core` import may be removed. Stripping it
 * unconditionally was safe only while unmodeled children were being
 * *deleted*. Now that they're carried, anything the compiler couldn't lower
 * in place survives to the output, and the import is what makes it resolve.
 *
 * Deliberately a word match rather than a `<Tag` match, and deliberately
 * biased toward keeping the import. A primitive can be referenced without
 * ever appearing as a tag (`const Label = Text` then `<Label/>`), and the
 * two failure modes are not symmetric: an unnecessary import is dead weight
 * a bundler drops, while a missing one breaks at runtime. On Web it doesn't
 * even break cleanly -- `Text` is a DOM global (the text-node interface),
 * so React is handed a DOM class where a component belongs and throws
 * something unrelated to the cause. `View` at least gives an honest
 * ReferenceError.
 *
 * The bias goes all the way: the import statement is part of the text this
 * searches, so in practice it always finds a primitive and the import
 * always survives. What actually removes it is the bundler's own
 * unused-specifier elision, once lowering has left nothing referring to it
 * -- which is the same outcome by a route that cannot be wrong. This
 * remains as the check that would keep a *used* one, and it is the reason
 * A value reference such as `const Label = Text` beside a lowered tree still resolves.
 */
/**
 * Whether a named-import statement binds a value the rest of the module
 * still refers to. A type-only specifier binds nothing at runtime. Over-
 * keeping is the safe direction, as for `referencesHozoPrimitive`: a name
 * that only appears in a comment keeps an import the bundler drops anyway.
 */
export function bindsUsedName(statement: string, rest: string): boolean {
  const list = /\{([^}]*)\}/.exec(statement)?.[1] ?? ''
  return list.split(',').some((specifier) => {
    const written = specifier.trim()
    if (written === '' || /^type\s/.test(written)) return false
    const local =
      written
        .split(/\s+as\s+/)
        .at(-1)
        ?.trim() ?? ''
    if (!/^[A-Za-z_$][\w$]*$/.test(local)) return false
    return new RegExp(`(?<![\\w$])${local.replaceAll('$', '\\$')}(?![\\w$])`).test(rest)
  })
}

export function referencesHozoPrimitive(code: string): boolean {
  return HOZO_PRIMITIVES.some((name) => new RegExp(`\\b${name}\\b`).test(code))
}

/**
 * A JSX call the automatic runtime produces: `_jsx(Tag, {...})`.
 *
 * Every spelling of it, because they are not interchangeable at runtime
 * and a check that knew only one would be right in production and blind
 * in development. `jsx` takes one child and `jsxs` takes several;
 * `jsxDEV` is what the development runtime exports instead of both, and
 * it is what a Vite dev server actually produced when this was first run
 * against one. The leading underscore is the renamed import MDX and Babel
 * emit; a source that imported the runtime itself would have neither.
 */
const JSX_CALL = /\b_?jsxs?(?:DEV)?\(\s*([A-Za-z_$][\w$]*)\s*,/g

/**
 * Hozo primitives that reached this pass already folded to function calls.
 *
 * Hozo reads JSX. An MDX plugin that is not told `jsx: true` folds the
 * document to `_jsx(View, { className: "p-4" })` before any of this runs,
 * and there is no JSX left to lower -- so every `className` in the file
 * passes through as written.
 *
 * That failure is silent, and worse than it looks. The elements are right,
 * the classes are on them, and a project that also runs Tailwind over the
 * same tree gets rules for those classes anyway -- so the page looks
 * correct and nothing is reported. A Hozo-only project loses the styling
 * for those elements entirely, with no error at build and none at run
 * time. `@astrojs/mdx` is the case that matters: it exposes no `jsx`
 * option at all (#137), so on Astro this is not a setting anybody forgot.
 *
 * Most of it Hozo now compiles. `Compiler.unfoldJsxCalls` writes the calls
 * back as JSX before lowering reads them, and `@hozo/vite` folds them
 * again on the way out -- the step it was already applying to its own
 * output. So this function is no longer the answer to the whole problem;
 * it is the answer to what is left, and it is asked of the *un-folded*
 * text. A call still named here is one with no JSX spelling at all -- a
 * computed prop name, a spread child -- which the un-folder declines
 * rather than approximates.
 *
 * Only names bound from a module the project trusts, because the
 * compiler's own rule is per tag rather than per file -- an `@expo/ui`
 * `Button` folded to a call is not something Hozo was going to lower.
 * Returned sorted and deduplicated, so the message reads the same on every
 * machine.
 */
export function foldedPrimitiveCalls(code: string, sources: readonly string[]): string[] {
  const bound = new Set<string>()
  for (const source of sources) {
    const escaped = source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const importRe = new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"]${escaped}['"]`, 'g')
    for (const match of code.matchAll(importRe)) {
      for (const part of (match[1] as string).split(',')) {
        // `View as Box` binds `Box`, which is the name the call site uses.
        const local = part
          .trim()
          .split(/\s+as\s+/)
          .pop()
          ?.trim()
        if (local) bound.add(local)
      }
    }
  }
  if (bound.size === 0) return []

  const folded = new Set<string>()
  for (const match of code.matchAll(JSX_CALL)) {
    const name = match[1] as string
    if (bound.has(name)) folded.add(name)
  }
  return [...folded].sort()
}

/** An event handler on a lowered element, which React will not send across a boundary. */
const HANDLER_PROP = /\son[A-Z]\w*=\{/

/**
 * Whether this module's output needs client-side JavaScript to be itself.
 *
 * A fact about what was emitted, not a diagnostic about where it will be
 * used -- and the difference is the whole design. Whether a module *is* a
 * server component cannot be read from the module: `'use client'` marks a
 * boundary, and a client component reached from another client component
 * carries no directive, which is the common case. So this says what the
 * output needs and leaves who needs to hear about it to the caller.
 *
 * Three things make an answer of `true`, each read from what was actually
 * emitted:
 *
 *   - a `@hozo/engine` import. `hozoInteractive`, `hozoScrollable` and
 *     `Dialog` are script by definition.
 *   - an event handler on a lowered element. `<Button onPress>` becomes
 *     `<button onClick={...}>`, and React refuses to pass a function from
 *     a server component to a DOM element.
 *   - a primitive the backend carried rather than lowered, `FlatList`
 *     being the one the Web backend always carries. That runs
 *     `@hozo/core`'s own component, and importing that module at all is
 *     what Next's App Router rejects.
 *
 * Biased toward `true`, deliberately and asymmetrically. A false `true`
 * costs a warning about a component that would have been fine. A false
 * `false` is a button rendered into a static Astro page with its handler
 * dropped -- no error at build, none at run time, and a UI that looks
 * correct and does nothing. That is why the third test is
 * `referencesHozoPrimitive`, a word match rather than a tag match: it says
 * yes to `const Label = Text`, and to a paragraph that happens to contain
 * the word.
 */
export function outputNeedsClientBoundary(
  components: readonly { jsx: string; runtimeImports: string[] }[],
): boolean {
  return components.some(
    (component) =>
      component.runtimeImports.length > 0 ||
      HANDLER_PROP.test(component.jsx) ||
      referencesHozoPrimitive(component.jsx),
  )
}

/** Compose copied fragments with actual class-name edits, not a spelling search. */
function namespaceSourceCopies(
  source: string,
  component: CompiledComponent,
  raw: string,
  jsx: string,
  copies: SourceCopy[],
  edits: SourceEdit[],
): SourceCopy[] {
  let previousEnd = 0
  for (const copy of [...copies].sort((a, b) => a.emittedStart - b.emittedStart)) {
    if (
      ![copy.spanStart, copy.spanEnd, copy.emittedStart, copy.emittedEnd].every(Number.isInteger) ||
      copy.spanStart < component.spanStart ||
      copy.spanEnd > component.spanEnd ||
      copy.spanEnd <= copy.spanStart ||
      copy.emittedStart < previousEnd ||
      copy.emittedEnd > raw.length ||
      copy.emittedEnd <= copy.emittedStart ||
      source.slice(copy.spanStart, copy.spanEnd) !== raw.slice(copy.emittedStart, copy.emittedEnd)
    ) {
      throw new Error('Invalid backend source-copy evidence; reference provenance is not assessed.')
    }
    previousEnd = copy.emittedEnd
  }
  const map = new SourceProvenance(raw)
  map.apply(raw, edits)
  const runs = map.unchangedRuns(jsx) ?? []
  return copies.flatMap((copy) =>
    runs.flatMap((run) => {
      const start = Math.max(copy.emittedStart, run.spanStart)
      const end = Math.min(copy.emittedEnd, run.spanEnd)
      if (start >= end) return []
      return [
        {
          spanStart: copy.spanStart + start - copy.emittedStart,
          spanEnd: copy.spanStart + end - copy.emittedStart,
          emittedStart: run.emittedStart + start - run.spanStart,
          emittedEnd: run.emittedStart + end - run.spanStart,
        },
      ]
    }),
  )
}

/**
 * What makes one module's class names its own.
 *
 * Keyed on the module's path *relative to the project root*, so the same
 * source compiles to the same class names on every machine: a developer's
 * checkout, CI, and a colleague's clone all agree, and a diff between two
 * builds' CSS means what it looks like it means. Hashing the absolute id
 * would have cost nothing to write and quietly made the output
 * machine-dependent.
 *
 * The query survives. Route-splitting frameworks transform several
 * query-qualified modules from one file and each owns different JSX -- the
 * same reason their stylesheets need separate paths, one layer down.
 */
export function moduleScope(root: string, file: string, id: string): string {
  const query = id.includes('?') ? id.slice(id.indexOf('?')) : ''
  const relative = (root ? path.relative(root, file) : file).replaceAll('\\', '/')
  return moduleIdHash(relative + query)
}

/**
 * A stable short hash of a module id.
 *
 * Route-splitting frameworks transform several query-qualified modules from
 * one source file, and each derived module owns different JSX -- so sharing
 * one companion stylesheet path would make the last transform overwrite the
 * others' CSS.
 */
export function moduleIdHash(id: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < id.length; index++) {
    hash = Math.imul(hash ^ id.charCodeAt(index), 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

/**
 * The stylesheet a module of this name writes beside itself.
 *
 * Exported because a bundler may need the name *before* the module is
 * compiled. Turbopack resolves a module's imports against a view of the
 * directory it took earlier, so a stylesheet the loader writes and then
 * imports in the same pass does not exist as far as the resolver is
 * concerned -- `@hozo/next` creates these empty up front for the same
 * reason it already creates `candidates.css` empty up front.
 *
 * Only the plain form. A derived module's name carries a hash of an id
 * that does not exist until something asks for it, so those cannot be
 * predicted and are not pre-created.
 */
export function cssFileNameFor(file: string): string {
  return `${path.basename(file)}.hozo.css`
}

export function sideEffectImport(specifier: string): string {
  return `import ${JSON.stringify(specifier)}\n`
}

/** @internal Keep React's client/server boundary ahead of every generated
 * import. Skip the parser when the first token cannot start a prologue. */
export function webModuleImportEdit(source: string, imports: string, file: string): SourceEdit {
  const couldHavePrologue =
    /^(?:\s|\/\/[^\n\r\u2028\u2029]*|\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\/)*(?:['"]|#!)/.test(source)
  const at = couldHavePrologue ? inspectOwnerClassSlots(source, [], file).insertionOffset : 0
  return { spanStart: at, spanEnd: at, replacement: at === 0 ? imports : `\n${imports}` }
}

export interface LoweredModule {
  /** The source with every compiled component spliced back in. */
  code: string
  /** Every component's CSS, concatenated in source order. */
  css: string
  /** The companion stylesheet's file name, unique per derived module. */
  cssFileName: string
  /** Its absolute path, next to the source file. */
  cssPath: string
  /**
   * Whether the emitted output needs client-side JavaScript.
   *
   * See `outputNeedsClientBoundary`. A fact about the output, not a
   * claim about where the module will be used.
   */
  needsClientBoundary: boolean
  diagnostics: CompileDiagnostic[]
}

export interface LowerModuleOptions {
  /**
   * What to do when Web output still contains JSX backed directly
   * by React Native after Hozo lowering.
   */
  unloweredReactNativeJsx?: UnloweredReactNativeJsxPolicy
  /** Analysis observes the real pipeline, rather than compiling it a second time. */
  observe?: (stage: LowerModuleStage) => void
  /** @internal Explicit owner-caller pipelines disable default audited-owner lowering so spans are not rewritten twice. */
  skipAuditedOwners?: boolean
  /** @internal Actual bundler-resolved contracts. Empty means there are no
   * owners for this file; only standalone callers may omit the list. */
  auditedOwners?: readonly AuditedOwnerContract[]
}

export interface LowerModuleStage {
  stage: 'canvas' | 'semantic' | 'residue' | 'resolution' | 'imports' | 'edits'
  /** Coordinates belong to this text; absent means a module-wide diagnostic. */
  source?: string
  diagnostics: CompileDiagnostic[]
  components?: CompiledComponent[]
  importDecisions?: ReactNativeImportDecision[]
  /** Actual splices in this stage's input, not an inferred diff of emitted source. */
  edits?: SourceEdit[]
}

/** @internal Canonical companion CSS identity, also for owner-only modules. */
export function runtimeImportOnlyModule(code: string, id: string, file: string): LoweredModule {
  const isDerivedModule = id.includes('?')
  const cssFileName = isDerivedModule
    ? `${path.basename(file)}.${moduleIdHash(id)}.hozo.css`
    : cssFileNameFor(file)
  return {
    code,
    css: '',
    cssFileName,
    cssPath: path.join(path.dirname(file), cssFileName),
    needsClientBoundary: false,
    diagnostics: [],
  }
}

/** Direct React Native imports that are still used as JSX tag roots. */
function directReactNativeJsxBindings(module: CompiledNativeModule): string[] {
  const used = new Set(module.jsxBindings)
  return [
    ...new Set(
      module.imports
        .filter((entry) => entry.source === 'react-native' && used.has(entry.local))
        .map((entry) =>
          entry.imported === entry.local ? entry.local : `${entry.imported} as ${entry.local}`,
        ),
    ),
  ].sort()
}

/**
 * Enforces the policy on unlowered React Native JSX elements in emitted Web source.
 *
 * This deliberately uses the parser's binding metadata rather than a tag
 * regexp: comments and type arguments are not JSX, aliases must be named by
 * their actual local binding, and `Animated.View` is rooted at the namespace
 * import. The extra parse exists only when policy is 'warn' or 'error', so
 * the default 'allow' build path incurs zero overhead.
 */
function checkUnloweredReactNativeJsx(
  code: string,
  file: string,
  compiler: Compiler,
  policy: UnloweredReactNativeJsxPolicy | undefined,
  bindings?: StylexExternalBinding[],
): CompileDiagnostic | undefined {
  if (!policy || policy === 'allow') return undefined
  const residue = directReactNativeJsxBindings(compiler.compileNativeModule(code, bindings))
  if (residue.length === 0) return undefined
  const message =
    `Web output still contains JSX backed directly by 'react-native' after lowering: ` +
    `${residue.join(', ')}. These elements require a React Native Web-compatible ` +
    `fallback, or lower them to Hozo primitives.`
  if (policy === 'error') {
    throw new Error(`[hozo] ${file}: UNLOWERED_REACT_NATIVE_JSX: ${message}`)
  }
  return {
    code: 'UNLOWERED_REACT_NATIVE_JSX',
    severity: 'warning',
    message,
    spanStart: 0,
    spanEnd: 0,
  }
}

/**
 * Lowers one module, or `undefined` when there is nothing to lower.
 *
 * `undefined` rather than an unchanged result on purpose: a caller that
 * returns the source it was given still marks the module as transformed,
 * and the distinction matters to Next's loader chain.
 */
export function lowerModule(
  code: string,
  id: string,
  file: string,
  compiler: Compiler,
  root: string,
  stylexModules?: StylexModuleCache,
  options: LowerModuleOptions = {},
): LoweredModule | undefined {
  const hasOwners =
    !options.skipAuditedOwners &&
    semanticModuleEligible(file, 'web') &&
    matchingAuditedOwners(code, options.auditedOwners).length > 0
  if (!hasOwners) {
    const lowered = lowerModuleUnchecked(code, id, file, compiler, root, stylexModules, options)
    return completeModuleResolution(lowered, root, file, options)
  }
  const provenance = new SourceProvenance(code)
  const observe = options.observe
  const tracked: LowerModuleOptions = {
    ...options,
    observe(event) {
      if (event.edits && event.source !== undefined) provenance.apply(event.source, event.edits)
      observe?.(event)
    },
  }
  const lowered = completeModuleResolution(
    lowerModuleUnchecked(code, id, file, compiler, root, stylexModules, tracked),
    root,
    file,
    tracked,
  )
  const previews = previewAuditedOwnerBatch(code, compiler, 'web', file, options.auditedOwners)
  return applyWebOwnerPreviews(code, id, file, lowered, provenance, previews)
}

/** @internal Retain the actual post-Canvas primitive parse across preparation.
 * Uses the same edits/import/diagnostic finalization as synchronous lowering.
 * Owns captured source until emit/dispose; no bundler writes happen here.
 */
export function prepareLowerModule(
  code: string,
  id: string,
  file: string,
  compiler: Compiler,
  root: string,
  stylexModules?: StylexModuleCache,
  options: LowerModuleOptions = {},
): PreparedModule<LoweredModule | undefined> {
  const result = lowerModuleOrPrepare(
    code,
    id,
    file,
    compiler,
    root,
    undefined,
    stylexModules,
    options,
  )
  return result.kind === 'prepared'
    ? result.module
    : ownedLowering(
        Object.freeze([]),
        () => result.output,
        () => {},
      )
}

export interface WebStyleContinuation {
  /** Import/JS structure for graph discovery; its CSS is not the final sheet. */
  initial: LoweredModule | undefined
  module: PreparedModule<LoweredModule | undefined>
}

/** @internal Discover Web imports now, emit final CSS from the same owned IR
 * after the bundler graph closes. Never patch already-parsed JavaScript: a
 * structural difference is an explicit failure, not permission to publish it.
 * Ordinary/ready transforms do not preview or retain a second output.
 */
export function prepareLowerModuleStyles(
  code: string,
  id: string,
  file: string,
  compiler: Compiler,
  root: string,
  stylexModules?: StylexModuleCache,
  options: LowerModuleOptions = {},
): WebStyleContinuation {
  const captured = { ...options }
  const result = lowerModuleUnchecked(
    code,
    id,
    file,
    compiler,
    root,
    stylexModules,
    captured,
    (source, bindings, compileOptions, finish): WebStyleContinuation => {
      const prepared = compiler.prepareWebModule(source, bindings, compileOptions)
      const observe = captured.observe
      try {
        // Analysis observes final semantic edits once, not a speculative run.
        captured.observe = undefined
        const initial = completeModuleResolution(finish(prepared.preview()), root, file, captured)
        const structure = initial && {
          code: initial.code,
          cssPath: initial.cssPath,
          cssFileName: initial.cssFileName,
          needsClientBoundary: initial.needsClientBoundary,
        }
        return {
          initial,
          module: ownedLowering(
            prepared.candidates,
            (context) => {
              const output = completeModuleResolution(
                finish(prepared.emit(context)),
                root,
                file,
                captured,
              )
              if (
                Boolean(output) !== Boolean(structure) ||
                (output &&
                  structure &&
                  (output.code !== structure.code ||
                    output.cssPath !== structure.cssPath ||
                    output.cssFileName !== structure.cssFileName ||
                    output.needsClientBoundary !== structure.needsClientBoundary))
              )
                throw new Error(
                  `[hozo] ${id}: TAILWIND_WEB_STRUCTURE_CHANGED: final styles changed the JavaScript already used for import discovery`,
                )
              return output
            },
            () => prepared.dispose(),
          ),
        }
      } catch (error) {
        prepared.dispose()
        throw error
      } finally {
        captured.observe = observe
      }
    },
  )
  if (result && 'initial' in result) return result
  const output = completeModuleResolution(result, root, file, captured)
  return {
    initial: output,
    module: ownedLowering(
      Object.freeze([]),
      () => output,
      () => {},
    ),
  }
}

/** @internal One actual parse, direct emission on a complete ready context,
 * or that same owned parse for the session's preparation path on a miss.
 */
export function lowerModuleOrPrepare(
  code: string,
  id: string,
  file: string,
  compiler: Compiler,
  root: string,
  ready?: PreparedTailwindContext,
  stylexModules?: StylexModuleCache,
  options: LowerModuleOptions = {},
): TailwindModuleAttempt<LoweredModule | undefined> {
  // The caller may reuse/mutate its options while preparation awaits. Capture
  // observer identity and policy just as the native handle captures parse facts.
  const captured = { ...options }
  const ownerBatch =
    !captured.skipAuditedOwners && semanticModuleEligible(file, 'web')
      ? prepareAuditedOwnerBatch(code, compiler, 'web', file, captured.auditedOwners)
      : undefined
  if (ownerBatch && ownerBatch.candidates.length === 0) ownerBatch.dispose()
  const activeOwners = ownerBatch && ownerBatch.candidates.length > 0 ? ownerBatch : undefined
  const provenance = activeOwners ? new SourceProvenance(code) : undefined
  if (activeOwners && provenance) {
    const observe = captured.observe
    captured.observe = (event) => {
      if (event.edits && event.source !== undefined) provenance.apply(event.source, event.edits)
      observe?.(event)
    }
  }
  let lowered: LoweredModule | undefined | TailwindModuleAttempt<LoweredModule | undefined>
  try {
    lowered = lowerModuleUnchecked(
      code,
      id,
      file,
      compiler,
      root,
      stylexModules,
      captured,
      (source, bindings, compileOptions, finish) => {
        const prepared = ready
          ? compiler.compileWebOrPrepare(source, ready, bindings, compileOptions)
          : compiler.prepareWebModule(source, bindings, compileOptions)
        if (Array.isArray(prepared)) {
          return {
            kind: 'complete' as const,
            output: completeModuleResolution(finish(prepared), root, file, captured),
          }
        }
        return {
          kind: 'prepared' as const,
          module: ownedLowering(
            prepared.candidates,
            (context) =>
              completeModuleResolution(finish(prepared.emit(context)), root, file, captured),
            () => prepared.dispose(),
          ),
        }
      },
    )
  } catch (error) {
    activeOwners?.dispose()
    throw error
  }
  const ordinary: TailwindModuleAttempt<LoweredModule | undefined> =
    lowered && 'kind' in lowered
      ? lowered
      : { kind: 'complete', output: completeModuleResolution(lowered, root, file, captured) }
  if (!activeOwners || !provenance) return ordinary
  if (ordinary.kind === 'prepared') {
    const candidates = Object.freeze(
      [...new Set([...ordinary.module.candidates, ...activeOwners.candidates])].sort(),
    )
    return {
      kind: 'prepared',
      module: ownedLowering(
        candidates,
        (context) => {
          const base = ordinary.module.emit(context)
          const previews = activeOwners.emit(context)
          return applyWebOwnerPreviews(code, id, file, base, provenance, previews)
        },
        () => {
          ordinary.module.dispose()
          activeOwners.dispose()
        },
      ),
    }
  }
  return {
    kind: 'prepared',
    module: ownedLowering(
      activeOwners.candidates,
      (context) =>
        applyWebOwnerPreviews(
          code,
          id,
          file,
          ordinary.output,
          provenance,
          activeOwners.emit(context),
        ),
      () => activeOwners.dispose(),
    ),
  }
}

function ownedLowering(
  candidates: readonly string[],
  emit: (context: PreparedTailwindContext) => LoweredModule | undefined,
  dispose: () => void,
): PreparedModule<LoweredModule | undefined> {
  let work: { emit: typeof emit; dispose: typeof dispose } | undefined = { emit, dispose }
  return {
    candidates,
    emit(context) {
      const current = work
      if (!current) throw new Error('Prepared lowering has already been emitted or disposed')
      work = undefined
      try {
        return current.emit(context)
      } finally {
        current.dispose()
      }
    },
    dispose() {
      const current = work
      work = undefined
      current?.dispose()
    },
  }
}

function completeModuleResolution(
  lowered: LoweredModule | undefined,
  root: string,
  file: string,
  options: LowerModuleOptions,
): LoweredModule | undefined {
  const policy = options.unloweredReactNativeJsx
  if (lowered && (policy === 'warn' || policy === 'error')) {
    const missing = missingReactNativeCompat(lowered.code, root, file)
    if (missing) {
      lowered.diagnostics.push(missing)
      options.observe?.({ stage: 'resolution', diagnostics: [missing] })
    }
  }
  return lowered
}

/** Directories `@hozo/rn-compat` is known to resolve from. */
const reactNativeCompatFound = new Set<string>()

/**
 * A warning when rewriting put `@hozo/rn-compat` into a module that cannot
 * resolve it.
 *
 * Rewriting is the project's choice; declaring the package it rewrites to
 * is the part that is easy to miss, because the source never names it. A
 * warning rather than an error: the bundler's own resolution failure is
 * already fatal, and what it cannot say is why the import is there. Only
 * a positive answer is cached, so installing the package mid-session
 * clears the warning on the next build.
 */
function missingReactNativeCompat(
  code: string,
  root: string,
  file: string,
): CompileDiagnostic | undefined {
  if (!code.includes('@hozo/rn-compat')) return undefined
  const directory = path.dirname(path.resolve(root, file))
  if (reactNativeCompatFound.has(directory)) return undefined
  try {
    createRequire(path.join(directory, 'hozo-resolve.js')).resolve('@hozo/rn-compat/package.json')
    reactNativeCompatFound.add(directory)
    return undefined
  } catch {
    return {
      code: 'RN_COMPAT_NOT_INSTALLED',
      severity: 'warning',
      message:
        `unloweredReactNativeJsx rewrote React Native imports to '@hozo/rn-compat', which ` +
        `${file} cannot resolve. Add @hozo/rn-compat to the application's dependencies.`,
      spanStart: 0,
      spanEnd: 0,
    }
  }
}

type SemanticStage<T> = (
  source: string,
  bindings: StylexExternalBinding[] | undefined,
  options: CompileOptions,
  finish: (components: CompiledComponent[]) => LoweredModule | undefined,
) => T

function lowerModuleUnchecked<T = never>(
  code: string,
  id: string,
  file: string,
  compiler: Compiler,
  root: string,
  stylexModules: StylexModuleCache | undefined,
  options: LowerModuleOptions,
  stage?: SemanticStage<T>,
): LoweredModule | undefined | T {
  // `.mdx` alongside `.tsx` because by the time this runs the MDX
  // transform has already turned the file into JSX; the extension is all
  // that still says where it came from. See `TRANSFORMABLE`.
  const isTransformed = file.endsWith('.mdx')
  const policy = options.unloweredReactNativeJsx
  const shouldRehome = policy === 'warn' || policy === 'error'
  const rehome = (input: string, components: boolean) =>
    shouldRehome
      ? rehomeReactNativeImports(
          input,
          components ? RN_OWNED_COMPONENT_EXPORTS : RN_OWNED_RUNTIME_EXPORTS,
          components ? '@hozo/core' : '@hozo/rn-compat',
          file,
          options.observe
            ? (importDecisions, edits) =>
                options.observe?.({
                  stage: 'imports',
                  source: input,
                  diagnostics: [],
                  importDecisions,
                  edits,
                })
            : undefined,
        )
      : input
  const apiLowered = rehome(code, false)
  const loweredApiImport = apiLowered !== code
  if (!semanticModuleEligible(file, 'web')) {
    const componentLowered = rehome(apiLowered, true)
    if (componentLowered !== apiLowered) return runtimeImportOnlyModule(componentLowered, id, file)
    return loweredApiImport ? runtimeImportOnlyModule(apiLowered, id, file) : undefined
  }

  const allowed = compiler.sources
  const canvas = lowerCanvasPaints(apiLowered, compiler, false)
  options.observe?.({
    stage: 'canvas',
    source: apiLowered,
    diagnostics: canvas.diagnostics,
    edits: canvas.edits,
  })
  // A cheap reject before parsing: a file mentioning none of the trusted
  // modules has nothing this can lower, and most of a project's files are
  // that. The real decision needs the AST and comes next.
  const hasSemanticCandidate = allowed.some((module) => code.includes(module))
  if (!hasSemanticCandidate && !canvas.touched) {
    let diagnostic: CompileDiagnostic | undefined
    if (shouldRehome && apiLowered.includes('react-native')) {
      diagnostic = checkUnloweredReactNativeJsx(apiLowered, file, compiler, policy)
      options.observe?.({ stage: 'residue', diagnostics: diagnostic ? [diagnostic] : [] })
    }
    if (loweredApiImport || diagnostic) {
      const mod = runtimeImportOnlyModule(canvas.code, id, file)
      if (diagnostic) mod.diagnostics.push(diagnostic)
      return mod
    }
    return undefined
  }

  // Per tag, not per file. A file mixing `react-native` with `@expo/ui`
  // is ordinary in an Expo app, and both export `Text`, `Button`, `List`,
  // `ListItem`, `ScrollView` and `TextInput` -- so refusing the whole file
  // left the half Hozo understands uncompiled, and accepting it would have
  // replaced a native SwiftUI button with a `<div>`. The compiler carries
  // a foreign tag verbatim and lowers the tree around it.
  // Canvas edits run first because a semantic root may carry a Canvas tree
  // verbatim. Compiling the semantic span from the original source would
  // otherwise paste the old className back over the nested Canvas edit.
  const stylexBindings = canvas.code.includes('@stylexjs/stylex')
    ? stylexModules?.bindingsFor(path.resolve(file))
    : undefined
  const finish = (components: CompiledComponent[]): LoweredModule | undefined => {
    options.observe?.({
      stage: 'semantic',
      source: canvas.code,
      diagnostics: components.flatMap((component) => component.diagnostics),
      components,
    })
    if (components.length === 0 && !canvas.touched) {
      const componentLowered = rehome(canvas.code, true)
      const diagnostic = checkUnloweredReactNativeJsx(
        componentLowered,
        file,
        compiler,
        policy,
        stylexBindings,
      )
      options.observe?.({ stage: 'residue', diagnostics: diagnostic ? [diagnostic] : [] })
      if (componentLowered !== canvas.code || loweredApiImport || diagnostic) {
        const mod = runtimeImportOnlyModule(componentLowered, id, file)
        if (diagnostic) mod.diagnostics.push(diagnostic)
        return mod
      }
      return undefined
    }

    let next = canvas.code
    let css = ''
    // Splice from the last span to the first so earlier offsets stay valid as
    // later (in the string, not necessarily in array order) edits are applied.
    const bySpanDescending = components
      .map((component, index) => ({ component, index }))
      .sort((a, b) => b.component.spanStart - a.component.spanStart)
    const scope = moduleScope(root, file, id)
    const semanticEdits: SourceEdit[] | undefined = options.observe ? [] : undefined
    for (const { component, index } of bySpanDescending) {
      const namespaceEdits: SourceEdit[] | undefined = options.observe ? [] : undefined
      const jsx = namespaceHozoClasses(component.jsx, index, scope, namespaceEdits)
      const componentCss = namespaceHozoClasses(component.css, index, scope)
      next = next.slice(0, component.spanStart) + jsx + next.slice(component.spanEnd)
      semanticEdits?.push({
        spanStart: component.spanStart,
        spanEnd: component.spanEnd,
        replacement: jsx,
        ...(component.sourceCopies && namespaceEdits
          ? {
              copies: namespaceSourceCopies(
                canvas.code,
                component,
                component.jsx,
                jsx,
                component.sourceCopies,
                namespaceEdits,
              ),
            }
          : {}),
      })
      css = componentCss + css
    }
    if (semanticEdits)
      options.observe?.({
        stage: 'edits',
        source: canvas.code,
        diagnostics: [],
        edits: semanticEdits,
      })

    // Only when nothing needs it. A primitive that survived lowering (carried
    // through `Child::Verbatim`) still has to resolve, and `@hozo/core`
    // exports real working React components for exactly this -- proposal
    // §2.3's "fall back gracefully".
    //
    // For a transformed source the question is asked of the text with the
    // import statement itself removed, because for those files nobody else
    // will ask it. `referencesHozoPrimitive` searches text that includes the
    // import, so it always finds a name and the import always survives --
    // deliberately, since every bundler elides an unused specifier
    // afterwards. Every bundler elides it *for a file whose extension says
    // TypeScript*: SWC and oxc both decide that from the name, and `.mdx`
    // is not one. The import then reaches the graph, `@hozo/core` is pulled
    // in, and Next's App Router rejects the page for calling `useState` in a
    // server component -- naming neither MDX nor the import.
    //
    // And never a statement that binds a name the module still uses. The
    // question above is asked about primitives, but the same statement can
    // import a pattern (`Alert as AlertPattern` from `@hozo/patterns`) that no
    // primitive name covers; removing it left the JSX naming a binding that
    // no longer existed, and the page failed with a ReferenceError (#983).
    const authoringEdits: SourceEdit[] | undefined = options.observe ? [] : undefined
    const withoutImport = next.replace(HOZO_AUTHORING_IMPORT_RE, (match, offset) => {
      if (bindsUsedName(match, next.slice(0, offset) + next.slice(offset + match.length))) {
        return match
      }
      authoringEdits?.push({ spanStart: offset, spanEnd: offset + match.length, replacement: '' })
      return ''
    })
    if (!referencesHozoPrimitive(isTransformed ? withoutImport : next)) {
      if (authoringEdits)
        options.observe?.({ stage: 'edits', source: next, diagnostics: [], edits: authoringEdits })
      next = withoutImport
    }

    // Insert after the prologue so a generated runtime import does not
    // turn a Next.js client module into a server module.
    const runtimeImports = [...new Set(components.flatMap((component) => component.runtimeImports))]
    if (runtimeImports.length > 0) {
      let unlowered: string | undefined
      if (runtimeImports.some((name) => FOUNDATION_HOST_IMPORTS.has(name))) {
        unlowered = canvas.code
        for (const { component } of bySpanDescending) {
          unlowered =
            unlowered.slice(0, component.spanStart) +
            ' '.repeat(component.spanEnd - component.spanStart) +
            unlowered.slice(component.spanEnd)
        }
      }
      const reconciled = reconcileRuntimeImports(next, runtimeImports, file, unlowered)
      if (reconciled.edits.length > 0) {
        options.observe?.({
          stage: 'edits',
          source: next,
          diagnostics: [],
          edits: reconciled.edits,
        })
        next = reconciled.code
      }
      if (reconciled.importsToAdd.length > 0) {
        const edit = webModuleImportEdit(
          next,
          generatedRuntimeImports(reconciled.importsToAdd.sort()),
          file,
        )
        options.observe?.({
          stage: 'edits',
          source: next,
          diagnostics: [],
          edits: [edit],
        })
        next = next.slice(0, edit.spanStart) + edit.replacement + next.slice(edit.spanEnd)
      }
    }

    next = rehome(next, true)
    const unloweredDiagnostic = checkUnloweredReactNativeJsx(
      next,
      file,
      compiler,
      policy,
      stylexBindings,
    )
    options.observe?.({
      stage: 'residue',
      diagnostics: unloweredDiagnostic ? [unloweredDiagnostic] : [],
    })

    const isDerivedModule = id.includes('?')
    const cssFileName = isDerivedModule
      ? `${path.basename(file)}.${moduleIdHash(id)}.hozo.css`
      : cssFileNameFor(file)

    const diagnostics = [
      ...canvas.diagnostics,
      ...components.flatMap((component) => component.diagnostics),
    ]
    if (unloweredDiagnostic) {
      diagnostics.push(unloweredDiagnostic)
    }

    return {
      code: next,
      css,
      cssFileName,
      cssPath: path.join(path.dirname(file), cssFileName),
      needsClientBoundary: outputNeedsClientBoundary(components),
      diagnostics,
    }
  }
  if (!hasSemanticCandidate) return finish([])
  const compileOptions = { rehomeReactNative: shouldRehome, tagEvidence: !!options.observe }
  return stage
    ? stage(canvas.code, stylexBindings, compileOptions, finish)
    : finish(compiler.compile(canvas.code, stylexBindings, compileOptions))
}

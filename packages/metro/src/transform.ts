// The actual source-rewrite logic, kept separate from `index.ts`'s Metro
// wiring so it's unit-testable in plain Node without needing a running
// Metro/Expo instance (none is available to verify against in this
// environment -- no device/simulator).
//
// Mirrors @hozo/vite's approach (splice compiled JSX at the exact
// span hozo_napi reports, strip the now-unreferenced @hozo/core import)
// with two Native-specific differences:
// - View/Text/Pressable aren't JSX intrinsics on Native the way div/span/
//   button are on Web -- they're real react-native exports, so the
//   stripped @hozo/core import must be replaced with one from
//   'react-native', not just deleted.
// - Styles aren't a separate CSS file/import -- they're inlined as a
//   `const hozoStyles = StyleSheet.create({...})` declaration in the same
//   file, since that's the idiomatic RN pattern.

import path from 'node:path'

import {
  type CompileDiagnostic,
  type CompiledNativeComponent,
  type CompiledNativeModule,
  type Compiler,
  createCompiler,
  type PreparedModule,
  type PreparedTailwindContext,
  type StylexExternalBinding,
} from '@hozo/compiler'
import { lowerCanvasPaints } from '@hozo/compiler/canvas'
import { isInstalledPackage, reportDiagnostics } from '@hozo/compiler/diagnostics'
import {
  composeNativeOwnerPreviews,
  generatedRuntimeImports,
  isMatchingHozoRuntimeImport,
  matchingAuditedOwners,
  prepareAuditedOwnerBatch,
  previewAuditedOwnerBatch,
  reconcileRuntimeImports,
  type SourceEdit,
  SourceProvenance,
} from '@hozo/compiler/lower'
import type {
  NativeTextInheritance,
  StylexModuleCache,
  TailwindModuleAttempt,
} from '@hozo/compiler/project'
import { importSpecifier, semanticModuleEligible } from '@hozo/compiler/project'
import { namespaceHozoIdentifiers, namespaceNativeJsx } from './native-source-evidence.ts'
import { candidateModulePath } from './project.ts'
import { recordWithheld, type WithheldSite } from './withheld-warnings.ts'

const HOZO_AUTHOR_IMPORT_RE =
  /import\s*\{([^}]*)\}\s*from\s*['"](@hozo\/(?:core|patterns|primitives|rn-compat|semantics|svg|typography))['"]\s*;?\s*\n?/g

/** @internal Actual stage input and UTF-16 edits, not a reconstructed source map. */
export type NativeRewriteObserver = (source: string, edits: readonly SourceEdit[]) => void

function prependNativeSource(source: string, prefix: string, observe?: NativeRewriteObserver) {
  if (prefix) observe?.(source, [{ spanStart: 0, spanEnd: 0, replacement: prefix }])
  return prefix + source
}

function nativeRewriteEdits(
  edits: { start: number; end: number; text: string; copies?: SourceEdit['copies'] }[],
): SourceEdit[] {
  const result: SourceEdit[] = []
  const insertions = new Map<number, SourceEdit>()
  for (const { start, end, text, copies } of edits) {
    const previous = start === end ? insertions.get(start) : undefined
    // The actual back-to-front rewriter prepends later insertions at an equal
    // offset. Publish that exact combined edit, not an ambiguous tie ordering.
    if (previous) previous.replacement = text + previous.replacement
    else {
      const edit = {
        spanStart: start,
        spanEnd: end,
        replacement: text,
        ...(copies ? { copies } : {}),
      }
      result.push(edit)
      if (start === end) insertions.set(start, edit)
    }
  }
  return result
}
function mergeStyleObjects(blocks: string[]): string {
  if (blocks.length === 1) {
    return blocks[0]!
  }
  const inner = blocks
    .map((block) => block.trim().replace(/^\{/, '').replace(/\}$/, '').trim())
    .join('\n')
  return `{\n${inner}\n}`
}

/// A compiler with no project theme, for the callers that have no project:
/// the unit tests, and anyone calling `transformHozoSource` directly. Made
/// once rather than per call -- it is the palette crossing the addon
/// boundary that this whole shape exists to do only once.
let fallback: Compiler | undefined
function defaultCompiler(): Compiler {
  fallback ??= createCompiler()
  return fallback
}

/**
 * Returns the rewritten source, or `null` if there's nothing for Hozo to
 * do: not a `.tsx` file, or no primitives from a module the project trusts.
 */
export function transformHozoSource(
  code: string,
  filename: string,
  projectRoot?: string,
  compiler: Compiler = defaultCompiler(),
  stylexModules?: StylexModuleCache,
  observe?: NativeRewriteObserver,
  textInheritance: NativeTextInheritance = 'unified',
  skipAuditedOwners = false,
  auditedOwners?: Parameters<typeof matchingAuditedOwners>[1],
): string | null {
  const hasOwners =
    !skipAuditedOwners &&
    semanticModuleEligible(filename, 'native') &&
    matchingAuditedOwners(code, auditedOwners).length > 0
  const provenance = hasOwners ? new SourceProvenance(code) : undefined
  const track: NativeRewriteObserver | undefined = provenance
    ? (input, edits) => {
        provenance.apply(input, edits)
        observe?.(input, edits)
      }
    : observe
  const options = nativeCompileOptions(track, textInheritance)
  const ordinary = transformWithModule(
    code,
    filename,
    projectRoot,
    compiler,
    stylexModules,
    (source, bindings, finish) =>
      finish(compiler.compileNativeModule(source, bindings, undefined, options)),
    track,
  )
  if (!provenance) return ordinary
  const previews = previewAuditedOwnerBatch(code, compiler, 'native', filename, auditedOwners)
  return composeNativeOwnerPreviews(code, ordinary, provenance, previews, observe)
}

/** @internal Stage at the real post-Canvas boundary, not an inspection parse
 * of the authored source. The ordinary/staged paths share all finalization.
 * Installing project sessions/watchers in Metro remains the adapter's job.
 */
export function transformHozoSourceOrPrepare(
  code: string,
  filename: string,
  projectRoot: string | undefined,
  compiler: Compiler,
  context?: PreparedTailwindContext,
  stylexModules?: StylexModuleCache,
  observe?: NativeRewriteObserver,
  textInheritance: NativeTextInheritance = 'unified',
  skipAuditedOwners = false,
  auditedOwners?: Parameters<typeof matchingAuditedOwners>[1],
): TailwindModuleAttempt<string | null> {
  const ownerBatch =
    !skipAuditedOwners && semanticModuleEligible(filename, 'native')
      ? prepareAuditedOwnerBatch(code, compiler, 'native', filename, auditedOwners)
      : undefined
  if (ownerBatch && ownerBatch.candidates.length === 0) ownerBatch.dispose()
  const activeOwners = ownerBatch && ownerBatch.candidates.length > 0 ? ownerBatch : undefined
  const provenance = activeOwners ? new SourceProvenance(code) : undefined
  const track: NativeRewriteObserver | undefined = provenance
    ? (input, edits) => {
        provenance.apply(input, edits)
        observe?.(input, edits)
      }
    : observe
  const options = nativeCompileOptions(track, textInheritance)
  let raw: TailwindModuleAttempt<string | null> | string | null
  try {
    raw = transformWithModule(
      code,
      filename,
      projectRoot,
      compiler,
      stylexModules,
      (source, bindings, finish): TailwindModuleAttempt<string | null> => {
        const parsed = context
          ? compiler.compileNativeOrPrepare(source, context, bindings, undefined, options)
          : compiler.prepareNativeModule(source, bindings, undefined, options)
        if ('components' in parsed) return { kind: 'complete', output: finish(parsed) }
        return { kind: 'prepared', module: ownNativeTransform(parsed, finish) }
      },
      track,
    )
  } catch (error) {
    activeOwners?.dispose()
    throw error
  }
  const ordinary: TailwindModuleAttempt<string | null> =
    typeof raw === 'object' && raw !== null ? raw : { kind: 'complete', output: raw }
  if (!activeOwners || !provenance) return ordinary
  if (ordinary.kind === 'prepared') {
    const candidates = Object.freeze(
      [...new Set([...ordinary.module.candidates, ...activeOwners.candidates])].sort(),
    )
    let active = true
    const dispose = () => {
      if (!active) return
      active = false
      ordinary.module.dispose()
      activeOwners.dispose()
    }
    return {
      kind: 'prepared',
      module: {
        candidates,
        emit(finalContext) {
          if (!active) throw new Error('Native transform has already been emitted or disposed')
          active = false
          try {
            const base = ordinary.module.emit(finalContext)
            const previews = activeOwners.emit(finalContext)
            return composeNativeOwnerPreviews(code, base, provenance, previews, observe)
          } finally {
            ordinary.module.dispose()
            activeOwners.dispose()
          }
        },
        dispose,
      },
    }
  }
  let active = true
  const dispose = () => {
    if (!active) return
    active = false
    activeOwners.dispose()
  }
  return {
    kind: 'prepared',
    module: {
      candidates: activeOwners.candidates,
      emit(finalContext) {
        if (!active) throw new Error('Native transform has already been emitted or disposed')
        active = false
        try {
          return composeNativeOwnerPreviews(
            code,
            ordinary.output,
            provenance,
            activeOwners.emit(finalContext),
            observe,
          )
        } finally {
          activeOwners.dispose()
        }
      },
      dispose,
    },
  }
}

/** Decision 013 is the default; 'compiled' is the project's opt-out. */
function nativeCompileOptions(
  observe: NativeRewriteObserver | undefined,
  textInheritance: NativeTextInheritance,
) {
  const options = {
    ...(observe ? { sourceEvidence: true } : {}),
    ...(textInheritance === 'unified' ? { textUnified: true } : {}),
  }
  return Object.keys(options).length > 0 ? options : undefined
}

function ownNativeTransform(
  module: PreparedModule<CompiledNativeModule>,
  finish: (module: CompiledNativeModule) => string | null,
): PreparedModule<string | null> {
  let owned: { module: typeof module; finish: typeof finish } | undefined = { module, finish }
  return {
    candidates: module.candidates,
    emit(context) {
      const current = owned
      if (!current) throw new Error('Native transform has already been emitted or disposed')
      owned = undefined
      try {
        return current.finish(current.module.emit(context))
      } finally {
        current.module.dispose()
      }
    },
    dispose() {
      const current = owned
      owned = undefined
      current?.module.dispose()
    },
  }
}

function transformWithModule<T>(
  code: string,
  filename: string,
  projectRoot: string | undefined,
  compiler: Compiler,
  stylexModules: StylexModuleCache | undefined,
  compile: (
    source: string,
    bindings: StylexExternalBinding[] | undefined,
    finish: (module: CompiledNativeModule) => string | null,
  ) => T,
  observe?: NativeRewriteObserver,
): T | string | null {
  if (!semanticModuleEligible(filename, 'native')) {
    return null
  }
  // A cheap reject before parsing; the real decision needs the AST.
  const hasSemanticCandidate = compiler.sources.some((module) => code.includes(module))
  if (!hasSemanticCandidate && !code.includes('@hozo/canvas')) {
    return null
  }
  const canvas = lowerCanvasPaints(code, compiler, true)
  if (canvas.changed) observe?.(code, canvas.edits)
  code = canvas.code
  report(canvas.diagnostics, filename, projectRoot, 'canvas')
  // `sources` reaches the compiler rather than gating the file here. It
  // was `code.includes('@hozo/core')`, which skipped every Expo and React
  // Native project on the grounds that it had not been rewritten -- while
  // the compiler underneath had always handled `react-native` imports and
  // produced identical output for them. See `@hozo/compiler/sources`.
  // Native lowering and the source binding metadata come from one parser
  // pass. Metro used to call `compileNative`, `foreignPrimitives`, then
  // `moduleImports` over the rewritten source -- three public operations
  // that each parsed the whole module, even though the compiler already
  // held the module record needed to answer all three.
  const stylexBindings = code.includes('@stylexjs/stylex')
    ? stylexModules?.bindingsFor(path.resolve(filename))
    : undefined
  if (!hasSemanticCandidate)
    return finishNativeTransform(code, filename, projectRoot, undefined, canvas.touched, observe)
  return compile(code, stylexBindings, (compiled) =>
    finishNativeTransform(code, filename, projectRoot, compiled, canvas.touched, observe),
  )
}

/**
 * The shared policy, plus a note of what it left out, for the summary a
 * bundle ends with (`withheld-warnings.ts`).
 */
function report(
  diagnostics: CompileDiagnostic[],
  filename: string,
  projectRoot: string | undefined,
  site: WithheldSite,
): void {
  const withheld = reportDiagnostics(
    diagnostics,
    filename,
    // eslint-disable-next-line no-console
    (message) => console.warn(message),
  )
  recordWithheld(projectRoot, filename, site, withheld)
}

function finishNativeTransform(
  code: string,
  filename: string,
  projectRoot: string | undefined,
  compiled: CompiledNativeModule | undefined,
  canvasTouched: boolean,
  observe?: NativeRewriteObserver,
): string | null {
  // A class React Native cannot draw, in a class prop no component lowered
  // -- one handed to a pattern (#1166). Before the early return: a file that
  // only wears patterns lowers nothing and is exactly where these live. Not
  // for a dependency's files, whose classes the app's author cannot change;
  // a warning on every build that nobody can act on teaches people to stop
  // reading them. Those are counted, though, and shown on request, like
  // every other installed package's warnings (#2508); only its errors stay
  // ignored here, as they were.
  if (compiled) {
    report(
      isInstalledPackage(filename)
        ? compiled.diagnostics.filter((diagnostic) => diagnostic.severity !== 'error')
        : compiled.diagnostics,
      filename,
      projectRoot,
      'classes',
    )
  }
  if (!compiled || compiled.components.length === 0) {
    // A count this site wrote for an earlier compile of the same file
    // would otherwise still stand.
    recordWithheld(projectRoot, filename, 'components', 0)
    return canvasTouched ? code : null
  }
  const components = compiled.components

  // Error-severity diagnostics stop the build. The case this exists for --
  // a Web-only utility like `block`/`grid` reaching the Native backend --
  // has no correct Native output, so continuing would ship a layout that
  // looks right on Web and is silently wrong on device. The policy itself
  // is shared with every other integration now; see
  // `@hozo/compiler/diagnostics` for why it stopped being Metro's alone.
  report(
    components.flatMap((component) => component.diagnostics),
    filename,
    projectRoot,
    'components',
  )

  // Names this file imports from a module the project does not trust, so
  // the guards below can tell a component Hozo declined from one it failed
  // to lower.
  const foreign = new Set(compiled.foreignPrimitives)
  const usedTags = new Set<string>()
  const styleBlocks: string[] = []
  components.forEach((component: CompiledNativeComponent, index: number) => {
    styleBlocks.push(namespaceHozoIdentifiers(component.styles, index))
    // What the compiler says it emitted, rather than what a regular
    // expression can find in what it emitted.
    //
    // The scan this replaces built a fresh `RegExp` per candidate tag per
    // component, tested each against the generated JSX, and then subtracted
    // the names the file imports from a module the project does not trust
    // -- because `<Text>` in the output might be React Native's or might be
    // `@expo/ui`'s carried through verbatim, and the text cannot say which.
    // The compiler can: a carried tag never passed through its lowering at
    // all, so it is not in this list.
    for (const tag of component.nativeImports) usedTags.add(tag)
    // `View`/`Text`/`Pressable` carried through `Child::Verbatim` are fine:
    // they resolve to the react-native imports above, which are the very
    // components Hozo lowers to. `Button` is not -- Hozo's Button is a
    // semantic primitive that lowers to Pressable, while react-native's
    // takes a `title` prop and renders no children. Neither that nor
    // `@hozo/core`'s Web `<button>` fallback works on a device, so this is
    // refused rather than silently mis-rendered.
    //
    // Unless the `Button` is somebody else's. `@expo/ui` exports one too,
    // and a carried `@expo/ui` Button is the correct outcome rather than a
    // failure -- the compiler declined to lower it on purpose, because it
    // is a native SwiftUI control and not a primitive at all.
    if (/<Button[\s/>]/.test(component.jsx) && !foreign.has('Button')) {
      throw new Error(
        `[hozo] ${filename}: a <Button> is inside an expression the compiler can't read, so it ` +
          `can't be lowered -- and React Native's own Button is a different component with a ` +
          `different API. Move it out of the expression, or use Pressable directly.`,
      )
    }
  })
  // Every rewrite as an offset-keyed edit, applied back-to-front so
  // earlier offsets stay valid. Two kinds share the list: replacing a
  // component's JSX, and inserting its hook declarations at the top of the
  // enclosing function.
  const edits: { start: number; end: number; text: string; copies?: SourceEdit['copies'] }[] = []
  const runtimeImports = new Set<string>()
  // Two components can live in one function, and both may need the same
  // hook. The binding is function-scoped, so a second `const` would be a
  // redeclaration -- and a second call would change the hook order.
  const declaredPerSlot = new Map<number, Set<string>>()
  const listedPerDeps = new Map<number, Set<string>>()

  components.forEach((component: CompiledNativeComponent, index: number) => {
    // The one hook a component works without: the resolver it replaces
    // already answers for the current scheme, so where no hook can go (a
    // concise arrow component, module scope) only the re-render on a change
    // of scheme is lost (#2780).
    const prelude =
      component.hookSlot === null || component.hookSlot === undefined
        ? component.prelude.filter((line) => line !== SCHEME_CLASSES)
        : component.prelude
    edits.push({
      start: component.spanStart,
      end: component.spanEnd,
      ...namespaceNativeJsx(component.jsx, index, observe ? component.sourceCopies : undefined),
    })

    // Collected before the prelude check, not inside it. Runtime imports
    // used to come only from hooks, which always have a prelude, so the two
    // were folded together -- and then `HozoSpaced` and `Dialog`
    // arrived, which need an import and no hook. Every component using
    // `space-*`, `divide-*` or a `Dialog` was emitting a module that
    // referenced an undefined identifier, which nothing caught because
    // nothing ran the output.
    for (const name of component.runtimeImports) {
      if (name === 'useHozoClasses' && !prelude.includes(SCHEME_CLASSES)) continue
      runtimeImports.add(name)
    }

    if (prelude.length === 0) {
      return
    }
    if (component.hookSlot === null || component.hookSlot === undefined) {
      // A hook needs a statement position. There isn't one at module
      // scope or in a component's concise arrow body, and inlining the call
      // into the JSX would break the rules of hooks the moment the element
      // sits behind a conditional. Nor in a `renderItem` or `.map` callback
      // with no component around it, which runs once per row (#2550). Nor in a class component's `render`, where
      // any hook is an invalid call (#1183).
      throw new Error(
        `[hozo] ${filename}: \`dark:\` and breakpoint variants need a React hook, which can ` +
          `only go inside a component function -- not at module scope, in a concise arrow body, ` +
          `in a callback outside a component, or in a class component's render. Move this JSX ` +
          `into a function component of its own with a block body ` +
          `(\`function Row() { return <View .../> }\`) and render that (\`<Row />\`).`,
      )
    }

    for (const at of component.hookDeps) {
      const listed = listedPerDeps.get(at) ?? new Set<string>()
      for (const line of prelude) {
        listed.add(line.slice('const '.length, line.indexOf(' =')))
      }
      listedPerDeps.set(at, listed)
    }

    const already = declaredPerSlot.get(component.hookSlot) ?? new Set<string>()
    const fresh = prelude.filter((line) => !already.has(line))
    for (const line of fresh) {
      already.add(line)
    }
    declaredPerSlot.set(component.hookSlot, already)
    if (fresh.length > 0) {
      edits.push({
        start: component.hookSlot,
        end: component.hookSlot,
        // The original statement may follow the opening brace on the same
        // line. End the inserted declarations too, so ASI can separate return.
        text: `\n  ${fresh.join('\n  ')}\n`,
      })
    }
  })

  for (const [at, listed] of listedPerDeps) {
    edits.push({ start: at, end: at, text: `${[...listed].join(', ')}, ` })
  }

  let next = code
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    next = next.slice(0, edit.start) + edit.text + next.slice(edit.end)
  }
  observe?.(code, nativeRewriteEdits(edits))

  // The import goes, except for the names still standing in the output.
  //
  // This used to be an unconditional delete, and an unconditional delete
  // is only safe if the compiler lowered everything it was given. It does
  // not: a tag it has no `Primitive` for is carried verbatim -- that is the
  // deliberate fallback -- and the carried reference then has nothing to
  // resolve to. `<Del>` is the case that found it. It is
  // `export const Del = Strikethrough` in `@hozo/typography`, the compiler
  // matches on the tag and does not know that one, so the output kept
  // `<Del>` and dropped the only import that defined it. On a device that
  // is `ReferenceError: Property 'Del' doesn't exist` and a dead app; in
  // every test this repository had, it was invisible.
  //
  // The Web half has always asked this question before deleting. This is
  // the same question, derived rather than listed: the import statement
  // names the bindings, so the survivors are whichever of those the
  // rewritten source still mentions. A hand-written list of primitives is
  // what let `Del` through in the first place.
  const authorImports = [...next.matchAll(HOZO_AUTHOR_IMPORT_RE)]
  const declaredByAuthor = authorImports.flatMap((match) => {
    const source = match[2] as `@hozo/${string}`
    return (match[1] ?? '')
      .split(',')
      .map((part) => part.trim().replace(/^type\s+/, ''))
      .filter(Boolean)
      .map((part) => {
        const [imported = '', local = imported] = part.split(/\s+as\s+/).map((name) => name.trim())
        return { imported, local, source }
      })
  })
  observe?.(
    next,
    authorImports.map((match) => ({
      spanStart: match.index!,
      spanEnd: match.index! + match[0].length,
      replacement: '',
    })),
  )
  next = next.replace(HOZO_AUTHOR_IMPORT_RE, '')

  // Only the bindings the file does not already have. These came from the
  // same original module record as the compiled roots; none of the edits
  // above changes an existing `react-native` import, so parsing `next` again
  // used to rediscover information that was already stable.
  const alreadyImported = new Set(
    compiled.imports.filter((entry) => entry.source === 'react-native').map((entry) => entry.local),
  )
  const mergedStyles = mergeStyleObjects(styleBlocks)
  // No styles means no declaration, and no `StyleSheet` import to go with
  // it. A React Native file with no Tailwind classes still reaches this --
  // Hozo may have semantic props to add to it -- and it was getting a
  // `const hozoStyles = StyleSheet.create({})` for its trouble, in every
  // such file in the project.
  const hasStyles = mergedStyles.replace(/\s/g, '') !== '{}'
  const needed = [...usedTags, ...(hasStyles ? ['StyleSheet'] : [])].filter(
    (name) => !alreadyImported.has(name),
  )
  const nativeSpecifiers = needed
  const rnImport =
    nativeSpecifiers.length > 0
      ? `import { ${nativeSpecifiers.join(', ')} } from 'react-native'\n`
      : ''

  // Whatever the author imported that is still standing and that nothing
  // else provides.
  //
  // Computed here rather than where the import was removed, because "still
  // standing" cannot be decided on the name alone: `View` and `Text` are in
  // the compiled output as React Native components under the same spelling,
  // and `CommandPalette as HozoCommandPalette` is provided by the generated
  // leaf import in `rest` (#2573). Subtracting both leaves only the bindings
  // the compiler carried verbatim and nothing else defines.
  const svg = [...runtimeImports].filter((name) => SVG_EXPORTS.has(name))
  const rest = [...runtimeImports].filter((name) => !SVG_EXPORTS.has(name))
  const providedByNative = new Set([...needed, ...alreadyImported])
  const providedByRuntime = new Set(rest)
  const carried = declaredByAuthor.filter(
    ({ imported, local, source }) =>
      !providedByNative.has(local) &&
      !(providedByRuntime.has(local) && isMatchingHozoRuntimeImport(local, source, imported)) &&
      new RegExp(`\\b${local}\\b`).test(next),
  )
  const carriedImports = new Map<string, string[]>()
  for (const { imported, local, source } of carried) {
    if (source === '@hozo/svg') continue
    const specifier = imported === local ? imported : `${imported} as ${local}`
    carriedImports.set(source, [...(carriedImports.get(source) ?? []), specifier])
  }
  const fallbackImports = [...carriedImports]
    .map(([source, specifiers]) => `import { ${specifiers.join(', ')} } from '${source}'\n`)
    .join('')
  const styleDeclaration = hasStyles
    ? `const hozoStyles = StyleSheet.create(${mergedStyles})\n`
    : ''
  next = prependNativeSource(next, `${rnImport}${fallbackImports}${styleDeclaration}`, observe)
  // SVG has a domain owner because `react-native-svg` is needed only by
  // projects that draw SVG on Native. Merge compiler-emitted names with a
  // namespace binding the compiler carried so one file never declares the
  // same `Svg` binding twice.
  const carriedSvg = carried
    .filter(({ source }) => source === '@hozo/svg')
    .map(({ imported, local }) => (imported === local ? imported : `${imported} as ${local}`))
  const svgSpecifiers = [...new Set([...svg, ...carriedSvg])]
  if (rest.length > 0) {
    // Reconcile against any remaining top-level binding and refuse true
    // collisions (#670, #2573) before anything is prepended.
    const reconciled = reconcileRuntimeImports(next, rest, filename)
    if (reconciled.edits.length > 0) {
      observe?.(next, reconciled.edits)
      next = reconciled.code
    }
    if (reconciled.importsToAdd.length > 0) {
      next = prependNativeSource(next, generatedRuntimeImports(reconciled.importsToAdd), observe)
    }
  }
  if (svgSpecifiers.length > 0) {
    next = prependNativeSource(
      next,
      `import { ${svgSpecifiers.join(', ')} } from '@hozo/svg'\n`,
      observe,
    )
  }

  // Only when something actually calls it. The candidate module is
  // generated at config time (see `./project.ts`); a file with no
  // unresolvable className must not depend on it having been generated.
  if (next.includes('hozoClasses(')) {
    if (projectRoot === undefined) {
      throw new Error(
        `[hozo] ${filename} has a className the compiler can't read, which needs the generated ` +
          `candidate module -- but no projectRoot was given, so its location is unknown. Call ` +
          `generateCandidateModule(projectRoot) from metro.config.js.`,
      )
    }
    const specifier = importSpecifier(filename, candidateModulePath(projectRoot))
    // The hook's binding shadows `hozoClasses`, so it reads the map by another name.
    const names = next.includes(SCHEME_CLASSES)
      ? 'hozoClasses, hozoClasses as hozoClassMap'
      : 'hozoClasses'
    next = prependNativeSource(next, `import { ${names} } from '${specifier}'\n`, observe)
  }

  return next
}

/** The prelude line `hozo_native` writes for a resolver that follows the colour scheme. */
const SCHEME_CLASSES = 'const hozoClasses = useHozoClasses(hozoClassMap)'

/**
 * The names `@hozo/svg` exports, so they can be told apart from
 * the ones on the main entry.
 *
 * Duplicated from that module rather than imported, because this runs in
 * the bundler's process and importing the Native entry would pull
 * `react-native` and `react-native-svg` into it. A list of sixteen names
 * that changes when SVG does, which is roughly never, and the compiler's
 * own `SvgElement` is the source both sides copy from.
 */
const SVG_EXPORTS = new Set([
  'Svg',
  'G',
  'Rect',
  'Circle',
  'Ellipse',
  'Line',
  'Path',
  'Polygon',
  'Polyline',
  'SvgText',
  'Defs',
  'LinearGradient',
  'RadialGradient',
  'Stop',
  'ClipPath',
  'Use',
  'TSpan',
  'TextPath',
  'Marker',
  'Mask',
  'Pattern',
  'SvgSymbol',
  'SvgImage',
  'ForeignObject',
  'Filter',
  'FeBlend',
  'FeColorMatrix',
  'FeComponentTransfer',
  'FeComposite',
  'FeConvolveMatrix',
  'FeDiffuseLighting',
  'FeDisplacementMap',
  'FeDistantLight',
  'FeDropShadow',
  'FeFlood',
  'FeFuncA',
  'FeFuncB',
  'FeFuncG',
  'FeFuncR',
  'FeGaussianBlur',
  'FeImage',
  'FeMerge',
  'FeMergeNode',
  'FeMorphology',
  'FeOffset',
  'FePointLight',
  'FeSpecularLighting',
  'FeSpotLight',
  'FeTile',
  'FeTurbulence',
  'SvgLink',
])

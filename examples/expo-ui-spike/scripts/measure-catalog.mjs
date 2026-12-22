// Full Tailwind v4.3.3 catalog compatibility measurement for `@expo/ui@58.2.0` (#2529).
//
// Uses the exact same unfiltered `tailwindcss` design system catalog (`getClassList()`)
// as `@hozo/tailwind-conformance` and `examples/nitro-ui-spike`, probing every entry
// across BOTH `@expo/ui/swift-ui` and `@expo/ui/jetpack-compose`, verifying `silent === 0`,
// and running strict bulk `tsc --noEmit` across every covered emission against the
// extracted `@expo/ui@58.2.0` contracts.

import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'
import { compile, compileExpoUi, compileNative } from '@hozo/compiler'
import { __unstable__loadDesignSystem } from 'tailwindcss'

const require = createRequire(import.meta.url)
const exampleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const contractsDir = path.join(exampleRoot, 'src', 'contracts')
const sampleSource = readFileSync(path.join(exampleRoot, 'src', 'sample-screen.tsx'), 'utf8')
const tscBin = path.join(path.dirname(require.resolve('typescript/package.json')), 'bin', 'tsc')
const tailwindDir = path.dirname(require.resolve('tailwindcss/package.json'))

const DELIBERATE_NO_OPS = new Set([
  'flex',
  'block',
  'inline-flex',
  'flex-col',
  'flex-nowrap',
  'border-solid',
  'transform',
  'transform-cpu',
  'transform-gpu',
  'bg-none',
  'whitespace-normal',
  'line-clamp-none',
  'overflow-visible',
  'not-italic',
  'filter-none',
  'shadow-none',
  'inset-shadow-none',
])

const NAMED_GAP_CODES = new Set([
  'WEB_ONLY_PROPERTY_ON_NATIVE',
  'NOT_WIRED_ON_NATIVE',
  'UNREADABLE_ARBITRARY_VALUE',
  'TAILWIND_VARIANT_NOT_SUPPORTED',
  'TAILWIND_IMPORTANT_NOT_LOWERED',
])

async function loadCatalog() {
  const design = await __unstable__loadDesignSystem('@import "tailwindcss";', {
    base: tailwindDir,
    loadStylesheet: async (id) => {
      const file = id === 'tailwindcss' ? path.join(tailwindDir, 'index.css') : id
      return { path: file, base: path.dirname(file), content: readFileSync(file, 'utf8') }
    },
  })
  return {
    candidates: design.getClassList().map(([name]) => name),
    design,
  }
}

function namespaceOf(candidate) {
  return candidate.replace(/^-/, '').split('-')[0]
}

function buildProbeSource(target, hostTag, className) {
  if (hostTag === 'Image') {
    const src = target === 'swift-ui' ? 'file:///a.png' : 'https://example.com/a.png'
    const cls = className ? ` className="${className}"` : ''
    return `import { Image } from '@hozo/core'\nexport function C() { return <Image src="${src}"${cls} /> }\n`
  }
  const cls = className ? ` className="${className}"` : ''
  return `import { ${hostTag} } from '@hozo/core'\nexport function C() { return <${hostTag}${cls}>x</${hostTag}> }\n`
}

function probeHost(target, hostTag, candidate, baselines) {
  const source = buildProbeSource(target, hostTag, candidate)
  const [component] = compileExpoUi(source, { target, wrapHost: false })
  if (!component) {
    return {
      emitted: false,
      refused: false,
      jsx: '',
      uiImports: [],
      modifierImports: [],
      diagnostics: [],
    }
  }
  const errors = component.diagnostics.filter((d) => d.severity === 'error')
  const gapErrors = errors.filter((d) => NAMED_GAP_CODES.has(d.code))
  const emitted = component.jsx !== baselines[hostTag]
  return {
    emitted,
    refused: gapErrors.length > 0,
    jsx: component.jsx,
    uiImports: component.uiImports,
    modifierImports: component.modifierImports,
    diagnostics: gapErrors,
  }
}

function probeComposed(target, candidate, baselines) {
  const ns = namespaceOf(candidate)
  let hostTag = 'View'
  let baseClass = null
  if (target === 'swift-ui' && (ns === 'from' || ns === 'via' || ns === 'to')) {
    baseClass = 'bg-linear-to-r from-black to-white'
  } else if (ns === 'shadow') {
    baseClass = 'shadow-md'
  } else if (target === 'jetpack-compose' && candidate.startsWith('inset-shadow-')) {
    baseClass = 'inset-shadow-sm'
  } else if (ns === 'leading' || ns === 'tracking') {
    hostTag = 'Text'
    baseClass = 'text-base'
  } else if (target === 'swift-ui' && ns === 'decoration') {
    hostTag = 'Text'
    baseClass = 'underline'
  } else if (target === 'jetpack-compose' && candidate === 'flex-wrap') {
    hostTag = 'View'
    baseClass = 'flex-row'
  } else if (
    target === 'swift-ui' &&
    (candidate === 'border-dashed' || candidate === 'border-dotted')
  ) {
    hostTag = 'View'
    baseClass = 'border'
  } else {
    return null
  }
  const baseRes = probeHost(target, hostTag, baseClass, baselines)
  const combined = probeHost(target, hostTag, `${baseClass} ${candidate}`, baselines)
  if (!combined.refused && combined.jsx !== baseRes.jsx) {
    return {
      host: hostTag,
      jsx: combined.jsx,
      uiImports: combined.uiImports,
      modifierImports: combined.modifierImports,
    }
  }
  return null
}

function classifyCandidate(target, candidate, design, baselines) {
  const view = probeHost(target, 'View', candidate, baselines)
  if (view.emitted && !view.refused) {
    return {
      verdict: 'COVERED',
      host: 'View',
      jsx: view.jsx,
      uiImports: view.uiImports,
      modifierImports: view.modifierImports,
    }
  }

  const text = probeHost(target, 'Text', candidate, baselines)
  if (text.emitted && !text.refused) {
    return {
      verdict: 'COVERED',
      host: 'Text',
      jsx: text.jsx,
      uiImports: text.uiImports,
      modifierImports: text.modifierImports,
    }
  }

  const img = probeHost(target, 'Image', candidate, baselines)
  if (img.emitted && !img.refused) {
    return {
      verdict: 'COVERED',
      host: 'Image',
      jsx: img.jsx,
      uiImports: img.uiImports,
      modifierImports: img.modifierImports,
    }
  }

  if (view.refused || text.refused || img.refused) {
    const first = view.diagnostics[0] ?? text.diagnostics[0] ?? img.diagnostics[0]
    return {
      verdict: 'REFUSED',
      reason: first?.message ?? 'refused',
      code: first?.code ?? 'WEB_ONLY_PROPERTY_ON_NATIVE',
    }
  }

  if (DELIBERATE_NO_OPS.has(candidate)) {
    return { verdict: 'NO_OP', reason: `matches @expo/ui/${target} default` }
  }

  const css = design.candidatesToCss([candidate])[0]
  if (!css || css.trim() === '') {
    return { verdict: 'NON_STYLE_TOKEN', reason: 'Tailwind emits no CSS rule for bare token' }
  }

  return { verdict: 'SILENT', css: css.replace(/\s+/g, ' ').trim() }
}

function runBulkTsc(target, coveredEntries) {
  const dir = mkdtempSync(path.join(exampleRoot, `.expo-typecheck-${target}-`))
  try {
    const uiModule = `@expo/ui/${target}`
    const modModule = `${uiModule}/modifiers`
    const uiImports = [...new Set(coveredEntries.flatMap((e) => e.uiImports))].sort()
    const modImports = [...new Set(coveredEntries.flatMap((e) => e.modifierImports))].sort()

    const lines = []
    if (uiImports.length > 0) {
      lines.push(`import { ${uiImports.join(', ')} } from '${uiModule}'`)
    }
    if (modImports.length > 0) {
      lines.push(`import { ${modImports.join(', ')} } from '${modModule}'`)
    }
    lines.push('export function AllCovered() {')
    lines.push('  return [')
    for (const entry of coveredEntries) {
      lines.push(`    // ${entry.candidate}`)
      lines.push(`    ${entry.jsx},`)
    }
    lines.push('  ]')
    lines.push('}')

    writeFileSync(path.join(dir, 'all.tsx'), `${lines.join('\n')}\n`, 'utf8')
    writeFileSync(
      path.join(dir, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          lib: ['ES2022'],
          module: 'ESNext',
          moduleResolution: 'bundler',
          jsx: 'react-jsx',
          strict: true,
          skipLibCheck: true,
          noEmit: true,
          allowImportingTsExtensions: true,
          paths: {
            'react-native': [path.join(contractsDir, 'react-native.ts')],
            '@expo/ui/swift-ui': [path.join(contractsDir, 'swift-ui.ts')],
            '@expo/ui/swift-ui/modifiers': [path.join(contractsDir, 'swift-ui-modifiers.ts')],
            '@expo/ui/jetpack-compose': [path.join(contractsDir, 'jetpack-compose.ts')],
            '@expo/ui/jetpack-compose/modifiers': [
              path.join(contractsDir, 'jetpack-compose-modifiers.ts'),
            ],
          },
        },
        files: ['all.tsx'],
      }),
      'utf8',
    )
    try {
      execFileSync(process.execPath, [tscBin, '--project', dir], { encoding: 'utf8' })
      return { total: coveredEntries.length, rejected: 0, errors: [] }
    } catch (error) {
      const stdout = String(error.stdout ?? error.stderr ?? '')
      const errorLines = stdout.split('\n').filter((line) => line.includes('error TS'))
      return {
        total: coveredEntries.length,
        rejected: errorLines.length,
        errors: errorLines.slice(0, 20),
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function measureTarget(target, candidates, design) {
  const baselines = {
    View: compileExpoUi(buildProbeSource(target, 'View', ''), { target, wrapHost: false })[0].jsx,
    Text: compileExpoUi(buildProbeSource(target, 'Text', ''), { target, wrapHost: false })[0].jsx,
    Image: compileExpoUi(buildProbeSource(target, 'Image', ''), { target, wrapHost: false })[0].jsx,
  }

  const counts = {
    total: candidates.length,
    covered: 0,
    composedCovered: 0,
    refused: 0,
    noOp: 0,
    nonStyleToken: 0,
    silent: 0,
  }

  const byNamespace = new Map()
  const coveredEntries = []
  const composedCoveredEntries = []
  const silentSamples = []

  const tStart = performance.now()
  for (const candidate of candidates) {
    const result = classifyCandidate(target, candidate, design, baselines)
    const ns = namespaceOf(candidate)
    const bucket = byNamespace.get(ns) ?? {
      namespace: ns,
      total: 0,
      covered: 0,
      composedCovered: 0,
      refused: 0,
      noOp: 0,
      nonStyleToken: 0,
      silent: 0,
    }
    bucket.total++
    if (result.verdict === 'COVERED') {
      counts.covered++
      bucket.covered++
      coveredEntries.push({
        candidate,
        host: result.host,
        jsx: result.jsx,
        uiImports: result.uiImports,
        modifierImports: result.modifierImports,
      })
    } else if (result.verdict === 'REFUSED') {
      const composed = probeComposed(target, candidate, baselines)
      if (composed) {
        counts.composedCovered++
        bucket.composedCovered++
        composedCoveredEntries.push({
          candidate,
          host: composed.host,
          jsx: composed.jsx,
          uiImports: composed.uiImports,
          modifierImports: composed.modifierImports,
        })
      }
      counts.refused++
      bucket.refused++
    } else if (result.verdict === 'NO_OP') {
      counts.noOp++
      bucket.noOp++
    } else if (result.verdict === 'NON_STYLE_TOKEN') {
      counts.nonStyleToken++
      bucket.nonStyleToken++
    } else {
      counts.silent++
      bucket.silent++
      if (silentSamples.length < 30) {
        silentSamples.push({ candidate, css: result.css })
      }
    }
    byNamespace.set(ns, bucket)
  }
  const elapsedSec = Number(((performance.now() - tStart) / 1000).toFixed(2))

  const styleBearing = counts.total - counts.nonStyleToken
  const totalUsable = counts.covered + counts.composedCovered
  const typecheck = runBulkTsc(target, [...coveredEntries, ...composedCoveredEntries])

  const topCovered = [...byNamespace.values()]
    .filter((b) => b.covered + b.composedCovered > 0)
    .sort((a, b) => b.covered + b.composedCovered - (a.covered + a.composedCovered))
    .slice(0, 20)

  const topRefused = [...byNamespace.values()]
    .filter((b) => b.refused - b.composedCovered > 0)
    .sort((a, b) => b.refused - b.composedCovered - (a.refused - a.composedCovered))
    .slice(0, 20)

  return {
    target,
    catalogEntries: counts.total,
    styleBearingEntries: styleBearing,
    nonStyleTokens: counts.nonStyleToken,
    standaloneCovered: counts.covered,
    composedOnlyCovered: counts.composedCovered,
    totalCoveredWithContext: totalUsable,
    standalonePct: Number(((counts.covered / styleBearing) * 100).toFixed(1)),
    withContextPct: Number(((totalUsable / styleBearing) * 100).toFixed(1)),
    refusedStandalone: counts.refused,
    refusedEvenWithContext: counts.refused - counts.composedCovered,
    noOp: counts.noOp,
    silent: counts.silent,
    silentSamples,
    typecheck,
    scanElapsedSec: elapsedSec,
    topCoveredNamespaces: topCovered,
    topRefusedNamespaces: topRefused,
  }
}

function measureLatency() {
  for (let i = 0; i < 10; i++) {
    compile(sampleSource)
    compileNative(sampleSource)
    compileExpoUi(sampleSource, { target: 'swift-ui' })
    compileExpoUi(sampleSource, { target: 'jetpack-compose' })
  }
  const iterations = 200
  const bench = (fn) => {
    const t0 = performance.now()
    for (let i = 0; i < iterations; i++) fn()
    return Number(((performance.now() - t0) / iterations).toFixed(3))
  }
  return {
    iterations,
    webMs: bench(() => compile(sampleSource)),
    reactNativeMs: bench(() => compileNative(sampleSource)),
    expoSwiftUiMs: bench(() => compileExpoUi(sampleSource, { target: 'swift-ui' })),
    expoComposeMs: bench(() => compileExpoUi(sampleSource, { target: 'jetpack-compose' })),
  }
}

const { candidates, design } = await loadCatalog()
const swiftUi = measureTarget('swift-ui', candidates, design)
const jetpackCompose = measureTarget('jetpack-compose', candidates, design)
const latency = measureLatency()

const report = {
  expoUiVersion: '58.2.0',
  tailwindVersion: '4.3.3',
  catalogEntries: candidates.length,
  swiftUi,
  jetpackCompose,
  latency,
}

console.log(JSON.stringify(report, null, 2))
if (
  swiftUi.silent > 0 ||
  jetpackCompose.silent > 0 ||
  swiftUi.typecheck.rejected > 0 ||
  jetpackCompose.typecheck.rejected > 0
) {
  process.exitCode = 1
}

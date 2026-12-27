// Full Tailwind v4.3.3 catalog compatibility measurement for NitroUI v0.8.0 (#2532).
//
// Uses the exact same unfiltered `tailwindcss` design system catalog (`getClassList()`)
// as `@hozo/tailwind-conformance`, checks every entry across View / Text / Image
// hosts, verifies `silent === 0`, and runs `tsc` across every emitted NitroUI prop
// object against `nitro-ui-contract.ts` (`nitro-ui-renderer@0.8.0`).

import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'
import { compile, compileNative, compileNitroUi } from '@hozo/compiler'
import { __unstable__loadDesignSystem } from 'tailwindcss'

const require = createRequire(import.meta.url)
const exampleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const contractPath = path.join(exampleRoot, 'src', 'nitro-ui-contract.ts')
const sampleSource = readFileSync(path.join(exampleRoot, 'src', 'sample-screen.tsx'), 'utf8')
const tscBin = path.join(path.dirname(require.resolve('typescript/package.json')), 'bin', 'tsc')
const tailwindDir = path.dirname(require.resolve('tailwindcss/package.json'))

const DELIBERATE_NO_OPS = new Set([
  'flex',
  'block',
  'inline-flex',
  'border-solid',
  'transform',
  'transform-cpu',
  'transform-gpu',
  'scale-z-100', // The identity scale needs no scaleZ prop.
  'bg-none',
  'whitespace-normal',
  'line-clamp-none',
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

// Image injects overflow: hidden even without a utility. That is not coverage.
const [bareImage] = compileNitroUi(
  "import { Image } from '@hozo/core'\nexport function C() { return <Image src={asset} /> }",
)

function probeHost(hostTag, candidate) {
  const body =
    hostTag === 'Image'
      ? `<Image src={asset} className="${candidate}" />`
      : `<${hostTag} className="${candidate}">x</${hostTag}>`
  const source = `import { ${hostTag} } from '@hozo/core'\nexport function C() { return ${body} }\n`
  const [component] = compileNitroUi(source)
  if (!component) {
    return { emitted: false, refused: false, jsx: '', diagnostics: [] }
  }
  const errors = component.diagnostics.filter((d) => d.severity === 'error')
  const gapErrors = errors.filter((d) => NAMED_GAP_CODES.has(d.code))
  const baseline = hostTag === 'Image' ? bareImage.jsx : `<${hostTag}>x</${hostTag}>`
  const emitted = component.jsx !== baseline
  return {
    emitted,
    refused: gapErrors.length > 0,
    jsx: component.jsx,
    diagnostics: gapErrors,
  }
}

function probeComposed(candidate) {
  const ns = namespaceOf(candidate)
  let hostTag = 'View'
  let baseClass = null
  if (ns === 'from' || ns === 'via' || ns === 'to') {
    baseClass = 'bg-linear-to-r from-black to-white'
  } else if (ns === 'shadow') {
    baseClass = 'shadow-md'
  } else if (candidate.startsWith('inset-shadow-')) {
    baseClass = 'inset-shadow-sm'
  } else if (ns === 'ring') {
    baseClass = 'ring-2'
  } else if (candidate.startsWith('inset-ring-')) {
    baseClass = 'inset-ring-2'
  } else if (ns === 'leading') {
    hostTag = 'Text'
    baseClass = 'text-base'
  } else {
    return null
  }
  const baseRes = probeHost(hostTag, baseClass)
  const combined = probeHost(hostTag, `${baseClass} ${candidate}`)
  if (!combined.refused && combined.jsx !== baseRes.jsx) {
    return { host: hostTag, jsx: combined.jsx }
  }
  return null
}

function classifyCandidate(candidate, design) {
  // Check whether Tailwind itself generates any CSS rule for this entry (e.g.
  // non-utility tokens like `group`, `peer`, `@container`, `not-sr-only`).
  const view = probeHost('View', candidate)
  if (view.emitted && !view.refused) {
    return { verdict: 'COVERED', host: 'View', jsx: view.jsx }
  }

  const text = probeHost('Text', candidate)
  if (text.emitted && !text.refused) {
    return { verdict: 'COVERED', host: 'Text', jsx: text.jsx }
  }

  const img = probeHost('Image', candidate)
  if (img.emitted && !img.refused) {
    return { verdict: 'COVERED', host: 'Image', jsx: img.jsx }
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
    return { verdict: 'NO_OP', reason: 'matches NitroUI default' }
  }

  // Some entries in Tailwind's `getClassList()` emit no CSS declarations on their own
  // (e.g. marker classes `group`, `peer`, `dark`, or theme-less tokens).
  const css = design.candidatesToCss([candidate])[0]
  if (!css || css.trim() === '') {
    return { verdict: 'NON_STYLE_TOKEN', reason: 'Tailwind emits no CSS rule for bare token' }
  }

  return { verdict: 'SILENT', css: css.replace(/\s+/g, ' ').trim() }
}

function runBulkTsc(coveredEntries) {
  const dir = mkdtempSync(path.join(exampleRoot, '.nitro-typecheck-'))
  try {
    const lines = [
      "import { View, Text, Image } from 'nitro-ui-renderer'",
      "declare const asset: NonNullable<import('nitro-ui-renderer').ImageProps['image']>",
      'export function AllCovered() {',
      '  return [',
    ]
    for (let i = 0; i < coveredEntries.length; i++) {
      lines.push(`    // ${coveredEntries[i].candidate}`)
      lines.push(`    ${coveredEntries[i].jsx},`)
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
            'nitro-ui-renderer': [contractPath],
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

function measureLatency() {
  // Warm up
  for (let i = 0; i < 10; i++) {
    compile(sampleSource)
    compileNative(sampleSource)
    compileNitroUi(sampleSource)
  }
  const iterations = 200
  const bench = (fn) => {
    const t0 = performance.now()
    for (let i = 0; i < iterations; i++) fn(sampleSource)
    return Number(((performance.now() - t0) / iterations).toFixed(3))
  }
  return {
    iterations,
    webMs: bench(compile),
    reactNativeMs: bench(compileNative),
    nitroUiMs: bench(compileNitroUi),
  }
}

const { candidates, design } = await loadCatalog()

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
  const result = classifyCandidate(candidate, design)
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
    coveredEntries.push({ candidate, host: result.host, jsx: result.jsx })
  } else if (result.verdict === 'REFUSED') {
    const composed = probeComposed(candidate)
    if (composed) {
      counts.composedCovered++
      bucket.composedCovered++
      composedCoveredEntries.push({ candidate, host: composed.host, jsx: composed.jsx })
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
const typecheck = runBulkTsc([...coveredEntries, ...composedCoveredEntries])
const latency = measureLatency()

const topCovered = [...byNamespace.values()]
  .filter((b) => b.covered + b.composedCovered > 0)
  .sort((a, b) => b.covered + b.composedCovered - (a.covered + a.composedCovered))
  .slice(0, 20)

const topRefused = [...byNamespace.values()]
  .filter((b) => b.refused - b.composedCovered > 0)
  .sort((a, b) => b.refused - b.composedCovered - (a.refused - a.composedCovered))
  .slice(0, 20)

const report = {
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
  latency,
  scanElapsedSec: elapsedSec,
  topCoveredNamespaces: topCovered,
  topRefusedNamespaces: topRefused,
}

console.log(JSON.stringify(report, null, 2))
if (counts.silent > 0 || typecheck.rejected > 0) {
  process.exitCode = 1
}

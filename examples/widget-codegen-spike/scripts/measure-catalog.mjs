// Full Tailwind v4.3.3 catalog compatibility measurement for standalone SwiftUI
// (WidgetKit) and Android Jetpack Glance 1.1 widget codegen (#2529 Track B).
//
// Uses the exact same unfiltered `tailwindcss` design system catalog (`getClassList()`)
// as `@hozo/tailwind-conformance`, `examples/nitro-ui-spike`, and `examples/expo-ui-spike`,
// verifying `silent === 0` on both targets and benchmarking compile latency across
// Web, React Native, `@expo/ui`, SwiftUI, and Jetpack Glance.

import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'
import { compile, compileExpoUi, compileNative, compileWidget } from '@hozo/compiler'
import { __unstable__loadDesignSystem } from 'tailwindcss'

const require = createRequire(import.meta.url)
const exampleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sampleSource = readFileSync(path.join(exampleRoot, 'src', 'status-widget.tsx'), 'utf8')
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
  'visible',
  'no-underline',
  'normal-case',
  'decoration-solid',
  'justify-start',
  'justify-normal',
  'items-start',
  'border-0',
  'invert-0',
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
  const cls = className ? ` className="${className}"` : ''
  if (hostTag === 'Image') {
    const src = target === 'swiftui' ? 'sf:star.fill' : 'drawable:ic_star'
    return `import { Image } from '@hozo/core'\nexport function Probe() { return <Image src="${src}"${cls} /> }\n`
  }
  if (hostTag === 'View') {
    // Two static children allow `gap-*` (Glance Spacer) and `justify-between`
    // (SwiftUI Spacer / Glance defaultWeight) to emit observable layout output.
    return `import { View, Text } from '@hozo/core'\nexport function Probe() { return <View${cls}><Text>a</Text><Text>b</Text></View> }\n`
  }
  return `import { ${hostTag} } from '@hozo/core'\nexport function Probe() { return <${hostTag}${cls}>x</${hostTag}> }\n`
}

function probeHost(target, hostTag, candidate, baselines) {
  const source = buildProbeSource(target, hostTag, candidate)
  const [component] = compileWidget(source, { target })
  if (!component) {
    return { emitted: false, refused: false, code: '', diagnostics: [] }
  }
  const errors = component.diagnostics.filter((d) => d.severity === 'error')
  const gapErrors = errors.filter((d) => NAMED_GAP_CODES.has(d.code))
  const emitted = component.code !== baselines[hostTag]
  return {
    emitted,
    refused: gapErrors.length > 0,
    code: component.code,
    diagnostics: gapErrors,
  }
}

function probeComposed(target, candidate, baselines) {
  const ns = namespaceOf(candidate)
  let hostTag = 'View'
  let baseClass = null
  if (target === 'swiftui' && (ns === 'from' || ns === 'via' || ns === 'to')) {
    baseClass = 'bg-linear-to-r from-black to-white'
  } else if (target === 'swiftui' && ns === 'shadow') {
    baseClass = 'shadow-md'
  } else if (target === 'swiftui' && (ns === 'leading' || ns === 'tracking')) {
    hostTag = 'Text'
    baseClass = 'text-base'
  } else if (target === 'swiftui' && ns === 'decoration') {
    hostTag = 'Text'
    baseClass = 'underline'
  } else if (
    target === 'swiftui' &&
    (candidate === 'border-dashed' || candidate === 'border-dotted')
  ) {
    hostTag = 'View'
    baseClass = 'border'
  } else {
    return null
  }
  const baseRes = probeHost(target, hostTag, baseClass, baselines)
  const combined = probeHost(target, hostTag, `${baseClass} ${candidate}`, baselines)
  if (!combined.refused && combined.code !== baseRes.code) {
    return { host: hostTag, code: combined.code }
  }
  return null
}

function classifyCandidate(target, candidate, design, baselines) {
  const view = probeHost(target, 'View', candidate, baselines)
  if (view.emitted && !view.refused) {
    return { verdict: 'COVERED', host: 'View', code: view.code }
  }
  const text = probeHost(target, 'Text', candidate, baselines)
  if (text.emitted && !text.refused) {
    return { verdict: 'COVERED', host: 'Text', code: text.code }
  }
  const img = probeHost(target, 'Image', candidate, baselines)
  if (img.emitted && !img.refused) {
    return { verdict: 'COVERED', host: 'Image', code: img.code }
  }

  const composed = probeComposed(target, candidate, baselines)
  if (composed) {
    return { verdict: 'COMPOSED', host: composed.host, code: composed.code }
  }

  if (DELIBERATE_NO_OPS.has(candidate)) {
    return { verdict: 'NO_OP' }
  }

  if (view.refused || text.refused || img.refused) {
    return {
      verdict: 'NAMED_GAP',
      reason:
        view.diagnostics[0]?.message ??
        text.diagnostics[0]?.message ??
        img.diagnostics[0]?.message ??
        'unsupported',
    }
  }

  const css = design.candidatesToCss([candidate])[0]
  if (!css) {
    return { verdict: 'NON_UTILITY' }
  }

  return { verdict: 'SILENT_DROP' }
}

function measureTarget(target, candidates, design) {
  const baselines = {
    View: compileWidget(buildProbeSource(target, 'View', ''), { target })[0].code,
    Text: compileWidget(buildProbeSource(target, 'Text', ''), { target })[0].code,
    Image: compileWidget(buildProbeSource(target, 'Image', ''), { target })[0].code,
  }

  const counts = {
    covered: 0,
    composed: 0,
    noOp: 0,
    namedGap: 0,
    nonUtility: 0,
    silent: 0,
  }
  const silentSamples = []
  const coveredNamespaces = new Map()
  const gapNamespaces = new Map()
  const coveredSamples = []

  const t0 = performance.now()
  for (const candidate of candidates) {
    const res = classifyCandidate(target, candidate, design, baselines)
    const ns = namespaceOf(candidate)
    switch (res.verdict) {
      case 'COVERED':
        counts.covered++
        coveredNamespaces.set(ns, (coveredNamespaces.get(ns) ?? 0) + 1)
        if (coveredSamples.length < 150) {
          coveredSamples.push({ candidate, code: res.code })
        }
        break
      case 'COMPOSED':
        counts.composed++
        coveredNamespaces.set(ns, (coveredNamespaces.get(ns) ?? 0) + 1)
        if (coveredSamples.length < 150) {
          coveredSamples.push({ candidate, code: res.code })
        }
        break
      case 'NO_OP':
        counts.noOp++
        break
      case 'NAMED_GAP':
        counts.namedGap++
        gapNamespaces.set(ns, (gapNamespaces.get(ns) ?? 0) + 1)
        break
      case 'NON_UTILITY':
        counts.nonUtility++
        break
      case 'SILENT_DROP':
        counts.silent++
        if (silentSamples.length < 25) silentSamples.push(candidate)
        break
    }
  }
  const scanMs = performance.now() - t0

  // Verify real Swift compilation on macOS across sampled covered outputs.
  let swiftcChecked = 0
  if (target === 'swiftui' && process.platform === 'darwin') {
    try {
      execFileSync('xcrun', ['--find', 'swiftc'], { stdio: 'ignore' })
      const dir = mkdtempSync(path.join(tmpdir(), 'hozo-widget-bulk-swiftc-'))
      try {
        const files = []
        for (let i = 0; i < coveredSamples.length; i++) {
          const renamed = coveredSamples[i].code.replace(
            /public struct Probe:/g,
            `public struct Probe${i}:`,
          )
          const f = path.join(dir, `Probe${i}.swift`)
          writeFileSync(f, renamed, 'utf8')
          files.push(f)
        }
        execFileSync('xcrun', ['swiftc', '-typecheck', '-parse-as-library', ...files], {
          encoding: 'utf8',
        })
        swiftcChecked = files.length
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    } catch (err) {
      throw new Error(`Bulk swiftc -typecheck failed: ${err.message}`)
    }
  }

  return {
    target,
    total: candidates.length,
    counts,
    silentSamples,
    scanMs,
    swiftcChecked,
    topCovered: [...coveredNamespaces.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12),
    topGaps: [...gapNamespaces.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12),
  }
}

function benchLatency(label, fn, iterations = 50) {
  for (let i = 0; i < 5; i++) fn()
  const t0 = performance.now()
  for (let i = 0; i < iterations; i++) fn()
  return { label, avgMs: (performance.now() - t0) / iterations }
}

const { candidates, design } = await loadCatalog()
console.log(`Tailwind v4.3.3 unfiltered catalog: ${candidates.length} entries`)

const swiftReport = measureTarget('swiftui', candidates, design)
const glanceReport = measureTarget('glance', candidates, design)

for (const r of [swiftReport, glanceReport]) {
  const usable = r.counts.covered + r.counts.composed
  const pct = ((usable / r.total) * 100).toFixed(1)
  const standalonePct = ((r.counts.covered / r.total) * 100).toFixed(1)
  console.log(`\n=== ${r.target} ===`)
  console.log(
    `standalone: ${r.counts.covered} (${standalonePct}%), composed: ${r.counts.composed}, total usable: ${usable} (${pct}%)`,
  )
  console.log(
    `no-ops: ${r.counts.noOp}, named gaps: ${r.counts.namedGap}, non-utility: ${r.counts.nonUtility}, silent: ${r.counts.silent}`,
  )
  console.log(`scan time: ${r.scanMs.toFixed(0)} ms, swiftc checked: ${r.swiftcChecked}`)
  console.log('top covered namespaces:', r.topCovered.map(([k, v]) => `${k}(${v})`).join(', '))
  console.log('top gap namespaces:', r.topGaps.map(([k, v]) => `${k}(${v})`).join(', '))
  if (r.counts.silent > 0) {
    console.error(`SILENT DROPS (${r.target}):`, r.silentSamples)
    process.exitCode = 1
  }
}

console.log('\n=== Compile latency on src/status-widget.tsx (50 iterations avg) ===')
const latencies = [
  benchLatency('Web (HTML/CSS)', () => compile(sampleSource)),
  benchLatency('React Native (StyleSheet)', () => compileNative(sampleSource)),
  benchLatency('@expo/ui SwiftUI', () => compileExpoUi(sampleSource, { target: 'swift-ui' })),
  benchLatency('@expo/ui Compose', () =>
    compileExpoUi(sampleSource, { target: 'jetpack-compose' }),
  ),
  benchLatency('Widget Codegen SwiftUI (.swift)', () =>
    compileWidget(sampleSource, { target: 'swiftui' }),
  ),
  benchLatency('Widget Codegen Glance (.kt)', () =>
    compileWidget(sampleSource, { target: 'glance' }),
  ),
]
for (const entry of latencies) {
  console.log(`  ${entry.label}: ${entry.avgMs.toFixed(3)} ms`)
}

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildA11yReport, renderA11yReportMarkdown } from './a11y-report.mjs'
import { ADDITIONAL_SIGNAL_MAP, CORPUS_A11Y_MAP } from './a11y-report-map.mjs'
import { run } from './index.mjs'

const cli = fileURLToPath(new URL('./cli.mjs', import.meta.url))
const capture = () => {
  const stream = {
    output: '',
    write(value) {
      stream.output += value
    },
  }
  return stream
}
const io = () => ({ stdout: capture(), stderr: capture() })

function fixture(t, files) {
  const root = mkdtempSync(path.join(tmpdir(), 'hozo-a11y-report-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const [file, source] of Object.entries(files)) {
    const target = path.join(root, file)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, source)
  }
  return root
}

const SHA_A = 'a'.repeat(64)
const SHA_B = 'b'.repeat(64)
const SHA_BINDING = 'c'.repeat(64)
const SHA_SOURCE = 'd'.repeat(64)
const COMMIT = '0123456789abcdef0123456789abcdef01234567'

function makeAudit(overrides = {}) {
  return {
    schemaVersion: 3,
    toolchain: {
      auditVersion: '0.12.0',
      compilerVersion: '0.12.0',
      binding: {
        specifier: '/abs/secret/hozo_napi.node',
        path: '/abs/secret/hozo_napi.node',
        sha256: SHA_BINDING,
      },
    },
    corpus: {
      name: 'demo-app',
      repository: 'https://private.example.invalid/org/secret-repo.git',
      commit: COMMIT,
      dirty: false,
      sourceDirectories: ['src'],
      sourceSha256: SHA_SOURCE,
      reproduceCommand: 'hozo dry-fit /abs/secret/checkout --token=xyz',
    },
    scope: {
      authoredFiles: 2,
      contextModules: 3,
      excludedFiles: 1,
    },
    analysis: {
      nativePlatform: 'android',
      contextStatus: 'prepared',
      sourceSelection: {
        include: ['src/**/*.tsx'],
        exclude: ['**/*.stories.tsx'],
      },
      contextModules: [
        { file: 'src/theme.ts', sha256: SHA_A },
        { file: 'src/tokens.ts', sha256: SHA_B },
        { file: 'src/styles.ts', sha256: SHA_A },
      ],
      excludedFiles: [{ file: 'src/Button.stories.tsx', reason: 'excluded-glob' }],
    },
    files: [
      {
        file: 'src/Checkout.tsx',
        platform: 'shared',
        sourceSha256: SHA_A,
        targets: {
          web: { status: 'completed', mode: 'web-module-lowering', semanticComponents: 1 },
          native: { status: 'completed', mode: 'native-compiler-probe', semanticComponents: 1 },
        },
        stages: [{ backend: 'web', stage: 'module-lowering', status: 'completed' }],
      },
      {
        file: 'src/helpers.ts',
        platform: 'shared',
        sourceSha256: SHA_B,
        targets: {
          web: { status: 'completed', mode: 'web-module-lowering', semanticComponents: 0 },
          native: { status: 'completed', mode: 'native-compiler-probe', semanticComponents: 0 },
        },
        stages: [{ backend: 'web', stage: 'module-lowering', status: 'completed' }],
      },
    ],
    findings: [
      {
        file: 'src/Checkout.tsx',
        backend: 'web',
        stage: 'module-lowering',
        code: 'A11Y_LABEL_NOT_IN_NAME',
        severity: 'warning',
        message: 'Interpolated private label "Secret Billing Code" is missing from name',
        location: { status: 'authored', spanStart: 10, spanEnd: 40, line: 42, column: 7 },
        subject: { kind: 'diagnostic-span', snippet: '<Button aria-label="Secret">Pay</Button>' },
      },
      {
        file: 'src/Checkout.tsx',
        backend: 'native',
        stage: 'semantic',
        code: 'A11Y_LABEL_NOT_IN_NAME',
        severity: 'warning',
        message: 'Native private label "Secret Billing Code" is missing from name',
        location: { status: 'authored', spanStart: 10, spanEnd: 40, line: 42, column: 7 },
      },
    ],
    // Deliberately bogus summary/comparison fields that must be ignored.
    diagnostics: { bySeverity: { error: 999 }, byCode: { A11Y_LABEL_NOT_IN_NAME: 999 } },
    comparison: { status: 'comparable', findings: { added: [{ after: { code: 'FAKE' } }] } },
    failurePolicy: { status: 'failed', exitCode: 1, reasons: ['policy failed'] },
    ...overrides,
  }
}

function makeSquare(audit, overrides = {}) {
  return {
    schemaVersion: 1,
    project: '/abs/secret/workspace/demo-app',
    setup: [
      { id: 'versions', title: 'Versions', status: 'passed', findings: [] },
      {
        id: 'css',
        title: 'Stylesheet',
        status: 'failed',
        findings: [
          {
            code: 'missing-theme-import',
            severity: 'error',
            message: 'Secret path /abs/secret/theme.css is missing @hozo/ui/theme.css',
            fix: 'Edit /abs/secret/theme.css',
          },
        ],
      },
    ],
    code: {
      status: 'failed',
      summary: '2 files on Web and Native: 0 errors, 2 warnings',
      compiler: { measuredWith: '0.12.0', project: '0.11.0' },
      findings: [
        {
          code: 'compiler-version-mismatch',
          severity: 'warning',
          message: 'Measured with 0.12.0 while project builds with 0.11.0',
          fix: 'npx @hozo/cli@0.11.0 square',
        },
      ],
      report: audit,
    },
    failurePolicy: { failOn: 'error', exitCode: 1, reasons: ['1 setup finding'] },
    ...overrides,
  }
}

test('equivalent dry-fit and square inputs yield identical counts, observations and gaps', async (t) => {
  const audit = makeAudit()
  const square = makeSquare(audit)
  const root = fixture(t, {
    'audit.json': JSON.stringify(audit),
    'square.json': JSON.stringify(square),
  })

  const dryJson = io()
  const sqJson = io()
  const dryMd = io()
  const sqMd = io()

  assert.equal(
    await run(['a11y-report', path.join(root, 'audit.json'), '--format', 'json'], dryJson),
    0,
  )
  assert.equal(
    await run(['a11y-report', path.join(root, 'square.json'), '--format', 'json'], sqJson),
    0,
  )
  assert.equal(await run(['a11y-report', path.join(root, 'audit.json')], dryMd), 0)
  assert.equal(await run(['a11y-report', path.join(root, 'square.json')], sqMd), 0)
  assert.equal(dryJson.stderr.output, '')
  assert.equal(sqJson.stderr.output, '')

  const a = JSON.parse(dryJson.stdout.output)
  const b = JSON.parse(sqJson.stdout.output)

  assert.equal(a.schemaVersion, 1)
  assert.equal(a.mappingVersion, 1)
  assert.equal(a.status, 'complete')
  assert.equal(b.status, 'complete')
  assert.deepEqual(a.counts, b.counts)
  assert.deepEqual(a.observations, b.observations)
  assert.deepEqual(a.scope.targets, b.scope.targets)
  assert.deepEqual(a.manualReview, b.manualReview)
  assert.equal(a.scope.authoredFiles, 2)
  assert.equal(a.scope.contextModules, 3)
  assert.equal(a.scope.excludedFiles, 1)
  // Web and Native observations are NOT collapsed.
  assert.equal(a.observations.length, 2)
  assert.equal(a.counts.corpusA11y.byBackend.web, 1)
  assert.equal(a.counts.corpusA11y.byBackend.native, 1)
  assert.equal(a.counts.corpusA11y.byBackend.source, 0)

  // Square keeps setup limitations and compiler version mismatch visible without leaking raw messages/paths.
  assert.equal(b.input.producer, 'square')
  assert.equal(b.input.compilerVersionMismatch, true)
  assert.equal(b.input.projectCompilerVersion, '0.11.0')
  assert.deepEqual(b.scope.setupLimitations, [
    { checkId: 'css', status: 'failed', findingCodes: ['missing-theme-import'] },
  ])
  assert.match(sqMd.stdout.output, /Compiler version mismatch/)
  assert.match(sqMd.stdout.output, /missing-theme-import/)

  // Private paths, URLs, commands, snippets and interpolated messages never leak into JSON or Markdown.
  for (const text of [
    dryJson.stdout.output,
    sqJson.stdout.output,
    dryMd.stdout.output,
    sqMd.stdout.output,
  ]) {
    assert.doesNotMatch(text, /Secret Billing Code/)
    assert.doesNotMatch(text, /aria-label="Secret"/)
    assert.doesNotMatch(text, /private\.example\.invalid/)
    assert.doesNotMatch(text, /\/abs\/secret/)
    assert.doesNotMatch(text, /--token=xyz/)
    assert.doesNotMatch(text, /npx @hozo\/cli@0\.11\.0/)
  }

  // Markdown preserves the three RFC 025 sections in order and mirrors JSON counts identically.
  const md = dryMd.stdout.output
  const s1 = md.indexOf('## 1. Scope and gaps')
  const s2 = md.indexOf('## 2. Observations to investigate')
  const s3 = md.indexOf('## 3. Tasks for a person')
  assert.ok(s1 > 0 && s2 > s1 && s3 > s2, 'expected sections 1, 2, 3 in order')
  assert.match(md, /\| Web \| complete \| 2 \| 1 \| 1 \| 0 \| none \|/)
  assert.match(md, /\| Native \(android probe\) \| complete \| 2 \| 1 \| 1 \| 0 \| none \|/)
  assert.match(md, /\| Corpus A11Y\/ARIA \| 2 \| 1 \| 1 \| 0 \|/)
  assert.match(md, /\| Additional signals \| 0 \| 0 \| 0 \| 0 \|/)
})

test('skipped code check (square --setup or fatal setup) renders not-assessed report and exits 2', async (t) => {
  const skippedSetup = {
    schemaVersion: 1,
    project: '/abs/secret/app',
    setup: [{ id: 'versions', title: 'Versions', status: 'passed', findings: [] }],
    code: { status: 'skipped', reason: 'Not run: --setup' },
  }
  const skippedFatal = {
    schemaVersion: 1,
    project: '/abs/secret/app',
    setup: [
      {
        id: 'adapter',
        title: 'Adapter',
        status: 'failed',
        fatal: true,
        findings: [
          {
            code: 'no-adapter',
            severity: 'error',
            message: 'No adapter in /abs/secret/app/vite.config.ts',
          },
        ],
      },
    ],
    code: {
      status: 'skipped',
      reason: 'Not run: the adapter check leaves nothing to compile [no-adapter]',
    },
  }
  const root = fixture(t, {
    'setup-only.json': JSON.stringify(skippedSetup),
    'fatal.json': JSON.stringify(skippedFatal),
  })

  for (const [file, expectedReason] of [
    ['setup-only.json', /--setup/],
    ['fatal.json', /fatal setup check \(adapter\)/],
  ]) {
    const jsonStreams = io()
    assert.equal(
      await run(['a11y-report', path.join(root, file), '--format', 'json'], jsonStreams),
      2,
    )
    assert.match(jsonStreams.stderr.output, /\[not-assessed\]\n$/)
    const report = JSON.parse(jsonStreams.stdout.output)
    assert.equal(report.status, 'not-assessed')
    assert.match(report.notAssessedReason, expectedReason)
    assert.equal(report.scope.targets.web.status, 'not-assessed')
    assert.equal(report.scope.targets.native.status, 'not-assessed')
    assert.equal(report.manualReview.length, 4)
    assert.ok(report.manualReview.every((item) => item.status === 'untested'))

    const mdStreams = io()
    assert.equal(await run(['a11y-report', path.join(root, file)], mdStreams), 2)
    assert.match(mdStreams.stderr.output, /\[not-assessed\]\n$/)
    assert.match(mdStreams.stdout.output, /not-assessed/)
    assert.match(mdStreams.stdout.output, /## 3\. Tasks for a person/)
    assert.doesNotMatch(mdStreams.stdout.output, /\/abs\/secret/)
  }
})

test('invalid inputs, unsupported schemas, and missing code.report fail with exit 2 and no report', async (t) => {
  const root = fixture(t, {
    'not-json.json': '{broken',
    'audit-v2.json': JSON.stringify({
      schemaVersion: 2,
      corpus: {},
      analysis: {},
      files: [],
      findings: [],
    }),
    'square-v2.json': JSON.stringify({
      schemaVersion: 2,
      setup: [],
      code: { status: 'skipped', reason: 'x' },
    }),
    'square-no-report.json': JSON.stringify({
      schemaVersion: 1,
      setup: [],
      code: { status: 'passed' },
    }),
    'square-skipped-no-reason.json': JSON.stringify({
      schemaVersion: 1,
      setup: [],
      code: { status: 'skipped' },
    }),
    'bad-finding-file.json': JSON.stringify(
      makeAudit({
        findings: [
          {
            file: 'src/Ghost.tsx',
            backend: 'web',
            stage: 'module-lowering',
            code: 'A11Y_LABEL_NOT_IN_NAME',
            severity: 'warning',
            message: 'x',
            location: { status: 'file' },
          },
        ],
      }),
    ),
    'bad-authored-location.json': JSON.stringify(
      makeAudit({
        findings: [
          {
            file: 'src/Checkout.tsx',
            backend: 'web',
            stage: 'module-lowering',
            code: 'A11Y_LABEL_NOT_IN_NAME',
            severity: 'warning',
            message: 'x',
            location: { status: 'authored', line: 1 },
          },
        ],
      }),
    ),
  })

  for (const [argv, code] of [
    [['a11y-report'], 'missing-report'],
    [['a11y-report', path.join(root, 'missing.json')], 'unreadable-report'],
    [['a11y-report', path.join(root, 'not-json.json')], 'invalid-json'],
    [['a11y-report', path.join(root, 'audit-v2.json')], 'unsupported-schema'],
    [['a11y-report', path.join(root, 'square-v2.json')], 'unsupported-schema'],
    [['a11y-report', path.join(root, 'square-no-report.json')], 'missing-audit-report'],
    [['a11y-report', path.join(root, 'square-skipped-no-reason.json')], 'invalid-report'],
    [['a11y-report', path.join(root, 'bad-finding-file.json')], 'invalid-report'],
    [['a11y-report', path.join(root, 'bad-authored-location.json')], 'invalid-report'],
    [['a11y-report', path.join(root, 'audit-v2.json'), '--format', 'yaml'], 'invalid-option'],
    [['a11y-report', path.join(root, 'audit-v2.json'), '--unknown'], 'unknown-option'],
  ]) {
    const mdStreams = io()
    assert.equal(await run(argv, mdStreams), 2, argv.join(' '))
    assert.equal(
      mdStreams.stdout.output,
      '',
      `must not emit report on invalid input: ${argv.join(' ')}`,
    )
    assert.match(mdStreams.stderr.output, new RegExp(`\\[${code}\\]\\n$`))

    if (!argv.includes('--format')) {
      const jsonStreams = io()
      assert.equal(await run([...argv, '--format', 'json'], jsonStreams), 2, argv.join(' '))
      assert.equal(JSON.parse(jsonStreams.stdout.output).error.code, code)
    }
  }
})

test('empty targets, one failed file, unresolved locations, source-only, unknown a11y, and additional signals', async (t) => {
  // 1. Empty targets -> not-assessed + exit 2.
  const emptyAudit = makeAudit({ files: [], findings: [] })
  const allFailedAudit = makeAudit({
    files: [
      {
        file: 'src/Broken.tsx',
        sourceSha256: SHA_A,
        targets: {
          web: { status: 'failed', mode: 'web-module-lowering', semanticComponents: 0 },
          native: { status: 'failed', mode: 'native-compiler-probe', semanticComponents: 0 },
        },
        stages: [{ backend: 'web', stage: 'module-lowering', status: 'failed' }],
      },
    ],
    findings: [],
  })

  const root = fixture(t, {
    'empty.json': JSON.stringify(emptyAudit),
    'all-failed.json': JSON.stringify(allFailedAudit),
  })

  for (const file of ['empty.json', 'all-failed.json']) {
    const streams = io()
    assert.equal(await run(['a11y-report', path.join(root, file), '--format', 'json'], streams), 2)
    assert.equal(JSON.parse(streams.stdout.output).status, 'not-assessed')
  }

  // 2. Partial assessment: one failed file on Native, unresolved locations, source-only, unknown A11Y_*,
  //    additional signals, module findings on file without JSX, and non-a11y diagnostics.
  const richAudit = makeAudit({
    files: [
      {
        file: 'src/Checkout.tsx',
        sourceSha256: SHA_A,
        targets: {
          web: { status: 'completed', mode: 'web-module-lowering', semanticComponents: 1 },
          native: { status: 'completed', mode: 'native-compiler-probe', semanticComponents: 1 },
        },
        stages: [],
      },
      {
        file: 'src/Dialog.tsx',
        sourceSha256: SHA_B,
        targets: {
          web: { status: 'completed', mode: 'web-module-lowering', semanticComponents: 0 },
          native: { status: 'failed', mode: 'native-compiler-probe', semanticComponents: 0 },
        },
        stages: [],
      },
    ],
    findings: [
      {
        file: 'src/Dialog.tsx',
        backend: 'web',
        stage: 'module-lowering',
        code: 'A11Y_DIALOG_WITHOUT_DISMISS',
        severity: 'warning',
        message: 'module finding on file without lowered components',
        location: { status: 'file' },
      },
      {
        file: 'src/Checkout.tsx',
        backend: 'source',
        stage: 'bindings',
        code: 'A11Y_FUTURE_RULE',
        severity: 'warning',
        message: 'unknown source-only a11y code',
        location: { status: 'unmapped' },
      },
      {
        file: 'src/Checkout.tsx',
        backend: 'web',
        stage: 'module-lowering',
        code: 'LOW_CONTRAST_TEXT_ON_SURFACE',
        severity: 'warning',
        message: 'contrast 2.1:1',
        location: { status: 'authored', spanStart: 0, spanEnd: 10, line: 12, column: 3 },
      },
      {
        file: 'src/Checkout.tsx',
        backend: 'native',
        stage: 'semantic',
        code: 'ROLE_HAS_NO_WEB_EQUIVALENT',
        severity: 'info',
        message: 'role note',
        location: { status: 'unmapped' },
      },
      {
        file: 'src/Checkout.tsx',
        backend: 'web',
        stage: 'module-lowering',
        code: 'FLEX_DIRECTION_UNSAID',
        severity: 'warning',
        message: 'non-a11y finding stays in original audit',
        location: { status: 'authored', spanStart: 0, spanEnd: 5, line: 5, column: 1 },
      },
    ],
  })

  const report = buildA11yReport(richAudit, { rendererVersion: '0.12.0' })
  assert.equal(report.status, 'partial')
  assert.deepEqual(report.scope.targets.web, {
    status: 'complete',
    selected: 2,
    lowered: 1,
    withoutComponents: 1,
    failed: 0,
    failedFiles: [],
  })
  assert.deepEqual(report.scope.targets.native, {
    status: 'partial',
    platformProbe: 'android',
    selected: 2,
    lowered: 1,
    withoutComponents: 0,
    failed: 1,
    failedFiles: ['src/Dialog.tsx'],
  })

  // Counts: source-only is NOT doubled into web & native; non-a11y stays out of observations.
  assert.deepEqual(report.counts, {
    corpusA11y: { total: 2, byBackend: { web: 1, native: 0, source: 1 } },
    additionalSignals: { total: 2, byBackend: { web: 1, native: 1, source: 0 } },
    unmappedA11y: 1,
    otherDiagnostics: 1,
  })
  assert.equal(report.observations.length, 4)

  // File & unmapped locations keep no invented coordinates.
  assert.deepEqual(report.observations[0].location, { status: 'file' })
  assert.deepEqual(report.observations[1].location, { status: 'unmapped' })
  assert.equal(report.observations[1].mapped, false)
  assert.deepEqual(report.observations[2].location, { status: 'authored', line: 12, column: 3 })
  assert.equal(report.observations[2].group, 'additional-signal')
  assert.deepEqual(report.observations[3].wcagReferences, [])
  assert.equal(report.observations[3].guidanceUrl, 'https://www.w3.org/TR/wcag2ict-22/')

  // Failed analysis file triggers an explicit manual review task.
  assert.ok(report.manualReview.some((item) => item.id === 'failed-analysis-files'))

  const md = renderA11yReportMarkdown(report)
  assert.match(md, /Native analysis incomplete\./)
  assert.match(md, /src\/Dialog\.tsx \(module-wide\)/)
  assert.match(md, /src\/Checkout\.tsx \(location unmapped\)/)
  assert.match(md, /`A11Y_FUTURE_RULE` \(warning\) \[unmapped\]/)
  assert.match(md, /### Additional signals/)
  assert.match(md, /\| Corpus A11Y\/ARIA \| 2 \| 1 \| 0 \| 1 \|/)
  assert.match(md, /\| Additional signals \| 2 \| 1 \| 1 \| 0 \|/)
  assert.match(md, /Other non-accessibility diagnostics remaining in the original audit: 1\./)
})

test('zero findings still shows scope, gaps, and full untested human checklist', () => {
  const report = buildA11yReport(makeAudit({ findings: [] }), { rendererVersion: '0.12.0' })
  assert.equal(report.status, 'complete')
  assert.equal(report.observations.length, 0)
  assert.equal(report.manualReview.length, 4)
  assert.ok(report.manualReview.every((item) => item.status === 'untested'))
  assert.equal('passed' in report, false)

  const md = renderA11yReportMarkdown(report)
  assert.match(md, /Zero static observations do not mean the app conforms/)
  assert.match(md, /## 3\. Tasks for a person/)
  assert.match(md, /Web, NVDA or VoiceOver/)
  assert.match(md, /Android, TalkBack/)
  assert.match(md, /iOS, VoiceOver/)
})

test('hostile Markdown, control characters, and absolute paths are escaped or omitted', () => {
  const hostilePath = 'src/[evil](https://attacker.invalid)\n# Heading\u001b[31m|cell`*_.tsx'
  const audit = makeAudit({
    corpus: {
      name: 'evil',
      repository: 'https://attacker.invalid/repo',
      commit: 'not-a-sha\n[link](https://attacker.invalid)',
      dirty: null,
      sourceDirectories: ['/etc/passwd', 'src/[dir](https://attacker.invalid)'],
      sourceSha256: 'bad-hash',
    },
    files: [
      {
        file: hostilePath,
        sourceSha256: SHA_A,
        targets: {
          web: { status: 'completed', mode: 'web-module-lowering', semanticComponents: 1 },
          native: { status: 'failed', mode: 'native-compiler-probe', semanticComponents: 0 },
        },
        stages: [],
      },
      {
        file: 'C:\\Users\\alice\\secret\\App.tsx',
        sourceSha256: SHA_B,
        targets: {
          web: { status: 'completed', mode: 'web-module-lowering', semanticComponents: 0 },
        },
        stages: [],
      },
    ],
    findings: [
      {
        file: hostilePath,
        backend: 'web',
        stage: 'stage|inject\n[bad](https://attacker.invalid)',
        code: 'A11Y_[evil](https://attacker.invalid)',
        severity: 'warning',
        message: '![img](https://attacker.invalid/pixel.png)',
        location: { status: 'authored', spanStart: 0, spanEnd: 1, line: 1, column: 1 },
      },
    ],
  })

  const report = buildA11yReport(audit, { rendererVersion: '0.12.0' })
  assert.equal(report.input.commit, null)
  assert.equal(report.input.sourceSha256, null)
  assert.equal(report.scope.authoredRoots[0], '<omitted-path>')
  assert.doesNotMatch(JSON.stringify(report), /\/etc\/passwd/)
  assert.doesNotMatch(JSON.stringify(report), /Users\/alice/)
  assert.equal(JSON.stringify(report).includes('\u001b'), false)

  const md = renderA11yReportMarkdown(report)
  assert.equal(md.includes('\u001b'), false)
  assert.doesNotMatch(md, /\/etc\/passwd/)
  assert.doesNotMatch(md, /Users\/alice/)
  assert.doesNotMatch(md, /pixel\.png/)
  // No unescaped Markdown links pointing to attacker.invalid.
  assert.doesNotMatch(md, /(?<!\\)\[[^\]]+\]\(https:\/\/attacker\.invalid/)
  // Every link in the Markdown must be a fixed W3C WCAG link.
  const links = [...md.matchAll(/(?<!\\)\[[^\]]+\]\(([^)]+)\)/g)].map((m) => m[1])
  assert.ok(links.length > 0)
  for (const url of links) {
    assert.ok(
      url.startsWith('https://www.w3.org/TR/WCAG22/') ||
        url.startsWith('https://www.w3.org/TR/wcag2ict-22/'),
      `unexpected link URL in Markdown: ${url}`,
    )
  }
})

test('every A11Y_* and ARIA_* diagnostic in the compiler catalog has an explicit mapping', () => {
  const catalog = JSON.parse(
    readFileSync(
      fileURLToPath(new URL('../../compiler/diagnostics.json', import.meta.url)),
      'utf8',
    ),
  )
  const compilerA11yCodes = Object.keys(catalog.codes)
    .filter((code) => /^(A11Y_|ARIA_)/.test(code))
    .sort()
  const mappedCodes = Object.keys(CORPUS_A11Y_MAP).sort()
  assert.deepEqual(
    mappedCodes,
    compilerA11yCodes,
    'Every A11Y_* and ARIA_* diagnostic in @hozo/compiler/diagnostics.json must have a mapping decision in a11y-report-map.mjs (RFC 025 §5)',
  )
  for (const code of Object.keys(ADDITIONAL_SIGNAL_MAP)) {
    assert.ok(
      Object.hasOwn(catalog.codes, code),
      `Additional signal ${code} must exist in @hozo/compiler/diagnostics.json`,
    )
  }
})

test('`a11y-report` loads no compiler, audit, or navigation packages and renders real dry-fit output', async (t) => {
  const root = fixture(t, {
    'src/App.tsx': [
      "import { Button } from '@hozo/core'",
      'export function App() {',
      '  return <Button onPress={() => {}} aria-label="Send">Save</Button>',
      '}',
      '',
    ].join('\n'),
  })

  const dryStreams = io()
  assert.equal(await run(['dry-fit', root, '--format', 'json'], dryStreams), 0)
  const auditFile = path.join(root, 'audit.json')
  writeFileSync(auditFile, dryStreams.stdout.output)

  const hook = `data:text/javascript,${encodeURIComponent(
    "import { registerHooks } from 'node:module'; registerHooks({ resolve(s, c, next) { if (/migration-audit|@hozo.(compiler|navigation)/.test(s)) process.stderr.write('loaded ' + s + '\\n'); return next(s, c) } })",
  )}`

  const jsonRun = spawnSync(
    process.execPath,
    ['--import', hook, cli, 'a11y-report', auditFile, '--format', 'json'],
    { encoding: 'utf8' },
  )
  assert.equal(jsonRun.status, 0, jsonRun.stderr)
  assert.equal(jsonRun.stderr, '')
  const parsed = JSON.parse(jsonRun.stdout)
  assert.equal(parsed.status, 'complete')
  assert.equal(parsed.input.producer, 'dry-fit')
  assert.ok(parsed.observations.some((obs) => obs.code === 'A11Y_LABEL_NOT_IN_NAME'))

  const mdRun = spawnSync(process.execPath, ['--import', hook, cli, 'a11y-report', auditFile], {
    encoding: 'utf8',
  })
  assert.equal(mdRun.status, 0, mdRun.stderr)
  assert.equal(mdRun.stderr, '')
  assert.match(mdRun.stdout, /A11Y_LABEL_NOT_IN_NAME/)
  assert.match(mdRun.stdout, /## 1\. Scope and gaps/)
  assert.match(mdRun.stdout, /## 2\. Observations to investigate/)
  assert.match(mdRun.stdout, /## 3\. Tasks for a person/)
})

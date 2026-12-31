// `hozo a11y-report <report>` (RFC 025, docs/rfcs/025-app-accessibility-report.md):
// render a static accessibility review report (Markdown or JSON) from one saved
// `hozo dry-fit --format json` (audit schema 3) or `hozo square --format json`
// (square schema 1) report.
//
// Reads one saved JSON file and loads no compiler addon, bundler config, or app
// module. Treats input as untrusted: omits source snippets, interpolated
// messages, absolute paths, repository URLs and command lines, and escapes
// Markdown and control characters in all rendered strings.

import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  classifyDiagnostic,
  MANUAL_REVIEW_EVIDENCE_FIELDS,
  MANUAL_REVIEW_PROMPTS,
  MAPPING_VERSION,
  WCAG_22_URL,
  WCAG2ICT_22_URL,
} from './a11y-report-map.mjs'

export const REPORT_SCHEMA_VERSION = 1

const NOT_CONFORMANCE_CLAIM =
  'Static review only. These observations are prompts for human investigation, not failed success criteria, a score, a count of unique defects, or an assertion of conformance.'

const help = `Usage: hozo a11y-report <report> [options]

Renders an accessibility review report from one saved \`hozo dry-fit --format json\`
(audit schema 3) or \`hozo square --format json\` (square schema 1) report.
Does not import the app, run the compiler, or assert conformance.

Options:
  --format markdown|json  Output format (default: markdown)
  --help                  Show this help

Exit codes:
  0  Rendered a valid complete or partial assessment
  2  Invalid input, unsupported schema, or no code assessment recorded (not-assessed)`

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

class ReportInputError extends Error {
  constructor(message, code) {
    super(message)
    this.code = code
  }
}

function cliVersion() {
  return JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
}

/**
 * Strip ASCII C0/C1 control characters and Unicode line/bidi controls so no
 * terminal escape, line break, or bidi spoof survives into JSON or Markdown.
 */
function sanitizeText(value) {
  let out = ''
  for (const ch of String(value)) {
    const code = ch.codePointAt(0)
    if (code === 0x09 || code === 0x0a || code === 0x0d) {
      out += ' '
      continue
    }
    if (
      code <= 0x1f ||
      (code >= 0x7f && code <= 0x9f) ||
      code === 0x2028 ||
      code === 0x2029 ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2066 && code <= 0x2069)
    ) {
      continue
    }
    out += ch
  }
  return out.replace(/ {2,}/g, ' ').trim()
}

const ABSOLUTE_OR_URL = /^(?:\/|\\|[a-zA-Z]:[/\\]|[a-zA-Z][a-zA-Z0-9+.-]*:\/\/)/

function sanitizeRelativePath(raw) {
  const cleaned = sanitizeText(raw).replaceAll('\\', '/')
  if (!cleaned) return '<omitted-path>'
  if (ABSOLUTE_OR_URL.test(cleaned)) return '<omitted-path>'
  return cleaned
}

function sanitizeVersion(raw) {
  if (typeof raw !== 'string') return null
  const cleaned = sanitizeText(raw)
  if (!cleaned || ABSOLUTE_OR_URL.test(cleaned)) return null
  return /^[0-9A-Za-z._+-]{1,64}$/.test(cleaned) ? cleaned : null
}

function sanitizeSha256(raw) {
  if (typeof raw !== 'string') return null
  const cleaned = raw.trim()
  return /^[0-9a-f]{64}$/i.test(cleaned) ? cleaned.toLowerCase() : null
}

function sanitizeCommit(raw) {
  if (typeof raw !== 'string') return null
  const cleaned = raw.trim()
  return /^[0-9a-f]{7,40}$/i.test(cleaned) ? cleaned.toLowerCase() : null
}

function sanitizeIdentifier(raw, fallback = 'unknown') {
  if (typeof raw !== 'string') return fallback
  const cleaned = sanitizeText(raw)
  return cleaned || fallback
}

/** Escape Markdown metacharacters and control characters for untrusted text. */
export function escapeMarkdown(text) {
  return sanitizeText(text).replace(/[\\`*_{}[\]<>()#!|~]/g, '\\$&')
}

function parseArgs(argv) {
  const options = { format: 'markdown' }
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument === '--help' || argument === '-h') return { help: true }
    if (argument === '--format') {
      const value = argv[++index]
      if (value === undefined)
        throw new ReportInputError('--format takes markdown or json', 'missing-value')
      if (value !== 'markdown' && value !== 'json')
        throw new ReportInputError(
          `--format takes markdown or json, got ${sanitizeText(value)}`,
          'invalid-option',
        )
      options.format = value
    } else if (argument.startsWith('-')) {
      throw new ReportInputError(
        `Unknown option ${sanitizeText(argument)}; use --help for usage`,
        'unknown-option',
      )
    } else if (options.file !== undefined) {
      throw new ReportInputError(
        `Unexpected argument ${sanitizeText(argument)}`,
        'unexpected-argument',
      )
    } else {
      options.file = argument
    }
  }
  if (!options.file) {
    throw new ReportInputError(
      'A JSON report path is required; use --help for usage',
      'missing-report',
    )
  }
  return options
}

function validateAuditSchema3(report) {
  if (!isObject(report) || !Number.isInteger(report.schemaVersion) || report.schemaVersion < 1) {
    throw new ReportInputError(
      'Expected a JSON report with an integer schemaVersion',
      'invalid-report',
    )
  }
  if (report.schemaVersion !== 3) {
    throw new ReportInputError(
      `Unsupported audit schema version ${report.schemaVersion}; expected 3`,
      'unsupported-schema',
    )
  }
  if (
    !isObject(report.corpus) ||
    typeof report.corpus.repository !== 'string' ||
    !isObject(report.analysis) ||
    !Array.isArray(report.files) ||
    !Array.isArray(report.findings)
  ) {
    throw new ReportInputError(
      'Audit schema 3 requires corpus, analysis, files and findings',
      'invalid-report',
    )
  }
  if (report.toolchain !== undefined && !isObject(report.toolchain)) {
    throw new ReportInputError('Invalid audit schema 3 toolchain', 'invalid-report')
  }
  if (report.scope !== undefined && !isObject(report.scope)) {
    throw new ReportInputError('Invalid audit schema 3 scope', 'invalid-report')
  }
  if (
    report.corpus.sourceDirectories !== undefined &&
    (!Array.isArray(report.corpus.sourceDirectories) ||
      report.corpus.sourceDirectories.some((entry) => typeof entry !== 'string'))
  ) {
    throw new ReportInputError('Invalid audit schema 3 sourceDirectories', 'invalid-report')
  }
  if (
    report.corpus.sourceDirectory !== undefined &&
    typeof report.corpus.sourceDirectory !== 'string'
  ) {
    throw new ReportInputError('Invalid audit schema 3 sourceDirectory', 'invalid-report')
  }
  if (
    report.analysis.nativePlatform !== undefined &&
    !['ios', 'android'].includes(report.analysis.nativePlatform)
  ) {
    throw new ReportInputError('Invalid audit schema 3 nativePlatform', 'invalid-report')
  }
  if (report.analysis.sourceSelection !== undefined && !isObject(report.analysis.sourceSelection)) {
    throw new ReportInputError('Invalid audit schema 3 sourceSelection', 'invalid-report')
  }
  if (
    report.analysis.contextModules !== undefined &&
    (!Array.isArray(report.analysis.contextModules) ||
      report.analysis.contextModules.some(
        (entry) =>
          !isObject(entry) || typeof entry.file !== 'string' || typeof entry.sha256 !== 'string',
      ))
  ) {
    throw new ReportInputError('Invalid audit schema 3 contextModules', 'invalid-report')
  }
  if (
    report.analysis.excludedFiles !== undefined &&
    (!Array.isArray(report.analysis.excludedFiles) ||
      report.analysis.excludedFiles.some(
        (entry) =>
          !isObject(entry) || typeof entry.file !== 'string' || typeof entry.reason !== 'string',
      ))
  ) {
    throw new ReportInputError('Invalid audit schema 3 excludedFiles', 'invalid-report')
  }

  const fileSet = new Set()
  for (const file of report.files) {
    if (
      !isObject(file) ||
      typeof file.file !== 'string' ||
      !file.file ||
      fileSet.has(file.file) ||
      typeof file.sourceSha256 !== 'string' ||
      !isObject(file.targets) ||
      !Array.isArray(file.stages)
    ) {
      throw new ReportInputError(
        'Invalid or duplicate audit schema 3 file record',
        'invalid-report',
      )
    }
    if (
      file.stages.some(
        (stage) => !isObject(stage) || !['completed', 'failed'].includes(stage.status),
      )
    ) {
      throw new ReportInputError('Invalid audit schema 3 stage record', 'invalid-report')
    }
    for (const [backend, target] of Object.entries(file.targets)) {
      if (
        !['web', 'native'].includes(backend) ||
        !isObject(target) ||
        !['completed', 'failed'].includes(target.status) ||
        typeof target.mode !== 'string' ||
        (target.semanticComponents !== undefined &&
          (!Number.isInteger(target.semanticComponents) || target.semanticComponents < 0))
      ) {
        throw new ReportInputError('Invalid audit schema 3 target record', 'invalid-report')
      }
    }
    fileSet.add(file.file)
  }

  for (const finding of report.findings) {
    if (
      !isObject(finding) ||
      !fileSet.has(finding.file) ||
      !['source', 'web', 'native'].includes(finding.backend) ||
      ['code', 'severity', 'message', 'stage'].some((key) => typeof finding[key] !== 'string') ||
      !isObject(finding.location) ||
      !['authored', 'unmapped', 'file'].includes(finding.location.status)
    ) {
      throw new ReportInputError('Invalid audit schema 3 finding record', 'invalid-report')
    }
    if (
      finding.location.status === 'authored' &&
      ['spanStart', 'spanEnd', 'line', 'column'].some(
        (key) => !Number.isInteger(finding.location[key]),
      )
    ) {
      throw new ReportInputError(
        'Invalid audit schema 3 authored finding location',
        'invalid-report',
      )
    }
  }

  return report
}

function sanitizeSkipReason(rawReason, setupChecks) {
  const text = sanitizeText(rawReason)
  if (/--setup\b/.test(text)) return 'Code analysis was skipped (--setup).'
  const fatalCheck = setupChecks.find((check) => check.fatal)
  if (fatalCheck) {
    return `Code analysis was skipped due to a fatal setup check (${sanitizeIdentifier(fatalCheck.id)}).`
  }
  const match = text.match(/^Not run: the ([a-zA-Z0-9_-]+) check leaves nothing to compile/)
  if (match) {
    return `Code analysis was skipped due to a fatal setup check (${sanitizeIdentifier(match[1])}).`
  }
  return 'Code analysis was skipped by the producer.'
}

function validateInputEnvelope(raw) {
  if (!isObject(raw) || !Number.isInteger(raw.schemaVersion) || raw.schemaVersion < 1) {
    throw new ReportInputError(
      'Expected a dry-fit (schema 3) or square (schema 1) JSON report with schemaVersion',
      'invalid-report',
    )
  }
  if (Array.isArray(raw.setup) && 'code' in raw) {
    if (raw.schemaVersion !== 1) {
      throw new ReportInputError(
        `Unsupported square schema version ${raw.schemaVersion}; expected 1`,
        'unsupported-schema',
      )
    }
    for (const check of raw.setup) {
      if (
        !isObject(check) ||
        typeof check.id !== 'string' ||
        !check.id ||
        typeof check.title !== 'string' ||
        !['passed', 'failed', 'skipped'].includes(check.status) ||
        !Array.isArray(check.findings) ||
        check.findings.some(
          (item) =>
            !isObject(item) ||
            typeof item.code !== 'string' ||
            typeof item.severity !== 'string' ||
            typeof item.message !== 'string',
        )
      ) {
        throw new ReportInputError('Invalid square schema 1 setup check record', 'invalid-report')
      }
    }
    if (!isObject(raw.code) || !['passed', 'failed', 'skipped'].includes(raw.code.status)) {
      throw new ReportInputError('Invalid square schema 1 code section', 'invalid-report')
    }
    if (
      raw.code.findings !== undefined &&
      (!Array.isArray(raw.code.findings) ||
        raw.code.findings.some(
          (item) =>
            !isObject(item) ||
            typeof item.code !== 'string' ||
            typeof item.severity !== 'string' ||
            typeof item.message !== 'string',
        ))
    ) {
      throw new ReportInputError('Invalid square schema 1 code findings', 'invalid-report')
    }
    if (raw.code.compiler !== undefined && !isObject(raw.code.compiler)) {
      throw new ReportInputError('Invalid square schema 1 compiler metadata', 'invalid-report')
    }
    if (raw.code.status === 'skipped') {
      if (typeof raw.code.reason !== 'string' || !raw.code.reason.trim()) {
        throw new ReportInputError(
          'Skipped square code section must include a non-empty reason',
          'invalid-report',
        )
      }
      return {
        producer: 'square',
        producerSchemaVersion: 1,
        audit: null,
        setupChecks: raw.setup,
        codeSkippedReason: sanitizeSkipReason(raw.code.reason, raw.setup),
        codeCompiler: null,
        compilerVersionMismatch: false,
      }
    }
    if (!isObject(raw.code.report)) {
      throw new ReportInputError(
        'Square report is missing required code.report audit payload',
        'missing-audit-report',
      )
    }
    const audit = validateAuditSchema3(raw.code.report)
    const measuredWith = sanitizeVersion(raw.code.compiler?.measuredWith)
    const projectCompiler = sanitizeVersion(raw.code.compiler?.project)
    const compilerVersionMismatch =
      Boolean(raw.code.findings?.some((finding) => finding.code === 'compiler-version-mismatch')) ||
      Boolean(measuredWith && projectCompiler && measuredWith !== projectCompiler)
    return {
      producer: 'square',
      producerSchemaVersion: 1,
      audit,
      setupChecks: raw.setup,
      codeSkippedReason: null,
      codeCompiler: { measuredWith, project: projectCompiler },
      compilerVersionMismatch,
    }
  }

  const audit = validateAuditSchema3(raw)
  return {
    producer: 'dry-fit',
    producerSchemaVersion: 3,
    audit,
    setupChecks: [],
    codeSkippedReason: null,
    codeCompiler: null,
    compilerVersionMismatch: false,
  }
}

function summarizeTarget(files, backend) {
  const selectedFiles = files.filter((file) => Object.hasOwn(file.targets, backend))
  let lowered = 0
  let withoutComponents = 0
  const failedFiles = []

  for (const file of selectedFiles) {
    const target = file.targets[backend]
    if (target.status !== 'completed') {
      failedFiles.push(sanitizeRelativePath(file.file))
    } else if ((target.semanticComponents ?? 0) > 0) {
      lowered += 1
    } else {
      withoutComponents += 1
    }
  }

  failedFiles.sort((a, b) => a.localeCompare(b))
  const selected = selectedFiles.length
  const failed = failedFiles.length
  const completed = lowered + withoutComponents
  const status =
    selected === 0 || completed === 0 ? 'not-assessed' : failed > 0 ? 'partial' : 'complete'

  return {
    status,
    selected,
    lowered,
    withoutComponents,
    failed,
    failedFiles,
  }
}

function emptyBackendCounts() {
  return { web: 0, native: 0, source: 0 }
}

/**
 * Build the canonical Report schema 1 JSON object from a validated raw input.
 * Pure projection: never reads the filesystem or substitutes the current checkout.
 */
export function buildA11yReport(rawInput, { rendererVersion = cliVersion() } = {}) {
  const parsed = validateInputEnvelope(rawInput)
  const { audit, setupChecks, codeSkippedReason, codeCompiler, compilerVersionMismatch } = parsed

  const setupLimitations = setupChecks
    .filter((check) => check.status !== 'passed')
    .map((check) => ({
      checkId: sanitizeIdentifier(check.id),
      status: check.status,
      findingCodes: [
        ...new Set(check.findings.map((item) => sanitizeIdentifier(item.code))),
      ].sort(),
    }))

  const input = {
    producer: parsed.producer,
    producerSchemaVersion: parsed.producerSchemaVersion,
    auditSchemaVersion: audit ? audit.schemaVersion : null,
    rendererVersion: sanitizeVersion(rendererVersion) ?? 'unknown',
    auditVersion: sanitizeVersion(audit?.toolchain?.auditVersion),
    compilerVersion: sanitizeVersion(
      audit?.toolchain?.compilerVersion ?? codeCompiler?.measuredWith,
    ),
    projectCompilerVersion: codeCompiler?.project ?? null,
    compilerVersionMismatch,
    bindingSha256: sanitizeSha256(audit?.toolchain?.binding?.sha256),
    commit: sanitizeCommit(audit?.corpus?.commit),
    dirty: typeof audit?.corpus?.dirty === 'boolean' ? audit.corpus.dirty : null,
    sourceSha256: sanitizeSha256(audit?.corpus?.sourceSha256),
  }

  const nativePlatformProbe = audit?.analysis?.nativePlatform ?? null
  const webTarget = audit
    ? summarizeTarget(audit.files, 'web')
    : {
        status: 'not-assessed',
        selected: 0,
        lowered: 0,
        withoutComponents: 0,
        failed: 0,
        failedFiles: [],
      }
  const nativeTarget = {
    ...(audit
      ? summarizeTarget(audit.files, 'native')
      : {
          status: 'not-assessed',
          selected: 0,
          lowered: 0,
          withoutComponents: 0,
          failed: 0,
          failedFiles: [],
        }),
    platformProbe: nativePlatformProbe,
  }

  const rawRoots = audit
    ? (audit.corpus.sourceDirectories ??
      (audit.corpus.sourceDirectory ? [audit.corpus.sourceDirectory] : []))
    : []
  const authoredRoots = rawRoots.map(sanitizeRelativePath)
  const includePatterns = Array.isArray(audit?.analysis?.sourceSelection?.include)
    ? audit.analysis.sourceSelection.include
        .filter((entry) => typeof entry === 'string')
        .map(sanitizeRelativePath)
    : null
  const excludePatterns = Array.isArray(audit?.analysis?.sourceSelection?.exclude)
    ? audit.analysis.sourceSelection.exclude
        .filter((entry) => typeof entry === 'string')
        .map(sanitizeRelativePath)
    : []

  const contextModules = Array.isArray(audit?.analysis?.contextModules)
    ? audit.analysis.contextModules.length
    : Number.isInteger(audit?.scope?.contextModules)
      ? audit.scope.contextModules
      : 0
  const excludedFiles = Array.isArray(audit?.analysis?.excludedFiles)
    ? audit.analysis.excludedFiles.length
    : Number.isInteger(audit?.scope?.excludedFiles)
      ? audit.scope.excludedFiles
      : 0

  const contextStatus =
    typeof audit?.analysis?.contextStatus === 'string'
      ? sanitizeIdentifier(audit.analysis.contextStatus, 'unknown')
      : null

  const scope = {
    authoredRoots,
    authoredFiles: audit ? audit.files.length : 0,
    contextModules,
    excludedFiles,
    includePatterns,
    excludePatterns,
    nativePlatformProbe,
    contextStatus,
    codeSkippedReason,
    setupLimitations,
    targets: {
      web: webTarget,
      native: nativeTarget,
    },
  }

  const observations = []
  const corpusByBackend = emptyBackendCounts()
  const additionalByBackend = emptyBackendCounts()
  let unmappedA11yCount = 0
  let otherDiagnosticsCount = 0

  if (audit) {
    for (const finding of audit.findings) {
      const classified = classifyDiagnostic(finding.code)
      if (!classified) {
        otherDiagnosticsCount += 1
        continue
      }
      const location =
        finding.location.status === 'authored'
          ? {
              status: 'authored',
              line: finding.location.line,
              column: finding.location.column,
            }
          : { status: finding.location.status }
      const observation = {
        index: observations.length,
        backend: finding.backend,
        stage: sanitizeIdentifier(finding.stage),
        file: sanitizeRelativePath(finding.file),
        location,
        code: sanitizeIdentifier(finding.code),
        severity: sanitizeIdentifier(finding.severity),
        group: classified.group,
        mapped: classified.mapped,
        wcagReferences: classified.wcagReferences,
        guidanceUrl: finding.backend === 'native' ? WCAG2ICT_22_URL : null,
        prompt: classified.prompt,
      }
      observations.push(observation)
      if (classified.group === 'corpus-a11y') {
        corpusByBackend[finding.backend] += 1
        if (!classified.mapped) unmappedA11yCount += 1
      } else {
        additionalByBackend[finding.backend] += 1
      }
    }
  }

  let status
  let notAssessedReason = null
  if (codeSkippedReason) {
    status = 'not-assessed'
    notAssessedReason = codeSkippedReason
  } else if (webTarget.status === 'not-assessed' && nativeTarget.status === 'not-assessed') {
    status = 'not-assessed'
    notAssessedReason =
      webTarget.selected === 0 && nativeTarget.selected === 0
        ? 'No authored files were selected for Web or Native analysis.'
        : 'All selected files failed analysis; no target completed.'
  } else if (webTarget.status === 'complete' && nativeTarget.status === 'complete') {
    status = 'complete'
  } else {
    status = 'partial'
  }

  const manualReview = MANUAL_REVIEW_PROMPTS.map((item) => ({
    id: item.id,
    target: item.target,
    status: 'untested',
    task: item.task,
    expectedObservation: item.expectedObservation,
    relatedObservationIndexes: observations
      .filter((obs) => item.matchObservation(obs))
      .map((obs) => obs.index),
  }))

  if (webTarget.failed > 0 || nativeTarget.failed > 0) {
    manualReview.push({
      id: 'failed-analysis-files',
      target: 'Failed analysis files',
      status: 'untested',
      task: 'Inspect every file that failed static analysis before drawing conclusions about affected targets.',
      expectedObservation:
        'Why static analysis failed and what assistive technology announces on those screens.',
      relatedObservationIndexes: [],
    })
  }

  const counts = {
    corpusA11y: {
      total: corpusByBackend.web + corpusByBackend.native + corpusByBackend.source,
      byBackend: corpusByBackend,
    },
    additionalSignals: {
      total: additionalByBackend.web + additionalByBackend.native + additionalByBackend.source,
      byBackend: additionalByBackend,
    },
    unmappedA11y: unmappedA11yCount,
    otherDiagnostics: otherDiagnosticsCount,
  }

  return {
    schemaVersion: REPORT_SCHEMA_VERSION,
    mappingVersion: MAPPING_VERSION,
    status,
    notAssessedReason,
    notConformanceClaim: NOT_CONFORMANCE_CLAIM,
    input,
    scope,
    counts,
    observations,
    evidenceTemplate: MANUAL_REVIEW_EVIDENCE_FIELDS,
    manualReview,
  }
}

const BACKEND_LABEL = { web: 'Web', native: 'Native', source: 'Source' }

function formatLocation(observation) {
  const file = escapeMarkdown(observation.file)
  if (observation.location.status === 'authored') {
    return `${file}:${observation.location.line}:${observation.location.column}`
  }
  if (observation.location.status === 'file') {
    return `${file} (module-wide)`
  }
  return `${file} (location unmapped)`
}

function formatReferences(observation) {
  const parts = observation.wcagReferences.map(
    (ref) => `[${ref.criterion} ${ref.title}](${ref.url})`,
  )
  if (observation.guidanceUrl) {
    parts.push(`[WCAG2ICT 2.2](${observation.guidanceUrl})`)
  }
  return parts.length ? parts.join(', ') : 'none assigned'
}

function formatCode(code) {
  return /^[A-Z0-9_]+$/.test(code) ? `\`${code}\`` : escapeMarkdown(code)
}

function renderObservationList(items) {
  return items.map((obs) => {
    const num = obs.index + 1
    const unmappedTag = obs.mapped ? '' : ' [unmapped]'
    return (
      `${num}. ${BACKEND_LABEL[obs.backend]} (${escapeMarkdown(obs.stage)}) · ` +
      `${formatLocation(obs)} · ${formatCode(obs.code)} (${escapeMarkdown(obs.severity)})${unmappedTag} — ` +
      `${obs.prompt} References: ${formatReferences(obs)}.`
    )
  })
}

function formatTargetHeadline(report) {
  if (report.status === 'not-assessed') {
    return `No code assessment recorded (not-assessed): ${escapeMarkdown(report.notAssessedReason ?? 'no reason recorded')}`
  }
  const gaps = []
  if (report.scope.targets.web.status === 'partial') gaps.push('Web analysis incomplete.')
  else if (report.scope.targets.web.status === 'not-assessed')
    gaps.push('Web analysis not assessed.')
  if (report.scope.targets.native.status === 'partial') gaps.push('Native analysis incomplete.')
  else if (report.scope.targets.native.status === 'not-assessed') {
    gaps.push('Native analysis not assessed.')
  }
  if (!gaps.length) return 'Static file processing completed for Web and Native.'
  return gaps.join(' ')
}

/**
 * Render a canonical Report schema 1 object into Markdown.
 * Three sections in RFC 025 order: scope and gaps, observations to investigate,
 * and tasks for a person. Counts and gaps mirror JSON identically.
 */
export function renderA11yReportMarkdown(report) {
  const { input, scope, counts, observations, manualReview } = report
  const lines = [
    '# Accessibility review report',
    '',
    `> **Static review only. ${formatTargetHeadline(report)}** No screen was run.`,
    `> ${report.notConformanceClaim}`,
    '',
    '## 1. Scope and gaps',
    '',
    `- **Report schema / mapping**: schema ${report.schemaVersion}, mapping ${report.mappingVersion} (renderer ${escapeMarkdown(input.rendererVersion)})`,
    `- **Input producer**: ${escapeMarkdown(input.producer)} (schema ${input.producerSchemaVersion}${input.auditSchemaVersion !== null ? `, audit schema ${input.auditSchemaVersion}` : ', no audit payload'})`,
    `- **Recorded tools**: audit ${escapeMarkdown(input.auditVersion ?? 'unknown')}, compiler ${escapeMarkdown(input.compilerVersion ?? 'unknown')}, binding SHA-256 ${escapeMarkdown(input.bindingSha256 ?? 'unknown')}`,
    `- **Source provenance**: commit ${escapeMarkdown(input.commit ?? 'unknown')}, dirty ${input.dirty === null ? 'unknown' : String(input.dirty)}, authored-source SHA-256 ${escapeMarkdown(input.sourceSha256 ?? 'unknown')}`,
    `- **Authored roots**: ${scope.authoredRoots.length ? scope.authoredRoots.map(escapeMarkdown).join(', ') : 'none recorded'}`,
    `- **File inventory**: ${scope.authoredFiles} authored file(s), ${scope.contextModules} context module(s) (counted separately), ${scope.excludedFiles} excluded file(s)`,
  ]

  if (scope.includePatterns?.length) {
    lines.push(`- **Include globs**: ${scope.includePatterns.map(escapeMarkdown).join(', ')}`)
  }
  if (scope.excludePatterns.length) {
    lines.push(`- **Exclude globs**: ${scope.excludePatterns.map(escapeMarkdown).join(', ')}`)
  }
  if (scope.contextStatus) {
    lines.push(`- **Context preparation**: ${escapeMarkdown(scope.contextStatus)}`)
  }

  lines.push(
    `- **Native platform probe**: ${scope.nativePlatformProbe ? escapeMarkdown(scope.nativePlatformProbe) : 'unknown'} (one Native static probe is not two device tests; Android TalkBack and iOS VoiceOver both require separate human testing).`,
  )

  if (scope.codeSkippedReason) {
    lines.push(`- **Code analysis skipped**: ${escapeMarkdown(scope.codeSkippedReason)}`)
  }
  if (input.compilerVersionMismatch) {
    lines.push(
      `- **Compiler version mismatch**: audited with ${escapeMarkdown(input.compilerVersion ?? 'unknown')}, project builds with ${escapeMarkdown(input.projectCompilerVersion ?? 'unknown')}.`,
    )
  }
  if (scope.setupLimitations.length) {
    lines.push('- **Setup limitations**:')
    for (const item of scope.setupLimitations) {
      const codes = item.findingCodes.length
        ? item.findingCodes.map(escapeMarkdown).join(', ')
        : 'none'
      lines.push(
        `  - ${escapeMarkdown(item.checkId)}: ${escapeMarkdown(item.status)} (finding codes: ${codes})`,
      )
    }
  }

  lines.push(
    '',
    'Target file processing (`complete` describes file processing only, never rule applicability):',
    '',
    '| Target | Status | Selected | Lowered | Without components | Failed | Failed files |',
    '| --- | --- | ---: | ---: | ---: | ---: | --- |',
  )

  for (const [label, target] of [
    ['Web', scope.targets.web],
    [
      scope.targets.native.platformProbe
        ? `Native (${escapeMarkdown(scope.targets.native.platformProbe)} probe)`
        : 'Native',
      scope.targets.native,
    ],
  ]) {
    const failedList = target.failedFiles.length
      ? target.failedFiles.map(escapeMarkdown).join(', ')
      : 'none'
    lines.push(
      `| ${label} | ${target.status} | ${target.selected} | ${target.lowered} | ${target.withoutComponents} | ${target.failed} | ${failedList} |`,
    )
  }

  lines.push(
    '',
    'Observation counts (source-only diagnostics are kept separate; Web and Native observations are not collapsed):',
    '',
    '| Category | Total | Web | Native | Source |',
    '| --- | ---: | ---: | ---: | ---: |',
    `| Corpus A11Y/ARIA | ${counts.corpusA11y.total} | ${counts.corpusA11y.byBackend.web} | ${counts.corpusA11y.byBackend.native} | ${counts.corpusA11y.byBackend.source} |`,
    `| Additional signals | ${counts.additionalSignals.total} | ${counts.additionalSignals.byBackend.web} | ${counts.additionalSignals.byBackend.native} | ${counts.additionalSignals.byBackend.source} |`,
  )

  if (counts.unmappedA11y > 0) {
    lines.push(
      '',
      `- **Unmapped A11Y/ARIA observations**: ${counts.unmappedA11y} (included in Corpus A11Y/ARIA above and marked \`[unmapped]\`).`,
    )
  }
  lines.push(
    '',
    `Other non-accessibility diagnostics remaining in the original audit: ${counts.otherDiagnostics}.`,
    '',
    '## 2. Observations to investigate',
    '',
    `Review prompts reference [WCAG 2.2](${WCAG_22_URL}) (and [WCAG2ICT 2.2](${WCAG2ICT_22_URL}) as context for Native). Never infer that a silent rule ran on every control.`,
    '',
  )

  const corpusObs = observations.filter((obs) => obs.group === 'corpus-a11y')
  const additionalObs = observations.filter((obs) => obs.group === 'additional-signal')

  if (report.status === 'not-assessed') {
    lines.push('No static observations are available because code analysis was not assessed.')
  } else if (observations.length === 0) {
    lines.push(
      'No static accessibility or ARIA observations were emitted in this audit. Zero static observations do not mean the app conforms; review the gaps above and complete the human tasks below.',
    )
  } else {
    if (corpusObs.length) {
      lines.push(
        '### Corpus A11Y and ARIA observations',
        '',
        ...renderObservationList(corpusObs),
        '',
      )
    } else {
      lines.push('### Corpus A11Y and ARIA observations', '', 'None emitted.', '')
    }
    if (additionalObs.length) {
      lines.push('### Additional signals', '', ...renderObservationList(additionalObs))
    }
  }

  lines.push(
    '',
    '## 3. Tasks for a person',
    '',
    'These are prompts for manual verification, not an exhaustive test plan and not a VPAT or Accessibility Conformance Report. Start with a real task, including an error and recovery.',
    '',
    `Record for each run: ${report.evidenceTemplate.join(', ')}.`,
    '',
    '| Target | Status | Task | What to record | Related observations |',
    '| --- | --- | --- | --- | --- |',
  )

  for (const item of manualReview) {
    const related = item.relatedObservationIndexes.length
      ? item.relatedObservationIndexes.map((index) => `#${index + 1}`).join(', ')
      : 'none'
    lines.push(
      `| ${item.target} | ${item.status} | ${item.task} | ${item.expectedObservation} | ${related} |`,
    )
  }

  return `${lines.join('\n')}\n`
}

/**
 * Run `hozo a11y-report`. Resolves to `{ exit, error?, reported? }`.
 * - Exit 0: valid complete or partial assessment rendered.
 * - Exit 2 (`reported: true`): valid `not-assessed` report rendered (e.g. skipped code check or empty targets).
 * - Exit 2 (`reported: false`): invalid input, missing file, or unsupported schema.
 */
export function runA11yReport(argv, io, cwd = process.cwd()) {
  let options
  try {
    options = parseArgs(argv)
  } catch (error) {
    if (!(error instanceof ReportInputError)) throw error
    return { exit: 2, error: { message: error.message, code: error.code } }
  }
  if (options.help) {
    io.stdout.write(`${help}\n`)
    return { exit: 0 }
  }

  const filePath = path.resolve(cwd, options.file)
  let rawText
  try {
    rawText = readFileSync(filePath, 'utf8')
  } catch (error) {
    return {
      exit: 2,
      error: {
        message: `Cannot read report file: ${sanitizeText(error.code ?? error.message)}`,
        code: 'unreadable-report',
      },
    }
  }

  let parsedJson
  try {
    parsedJson = JSON.parse(rawText)
  } catch (error) {
    return {
      exit: 2,
      error: {
        message: `Report is not valid JSON: ${sanitizeText(error.message)}`,
        code: 'invalid-json',
      },
    }
  }

  let report
  try {
    report = buildA11yReport(parsedJson)
  } catch (error) {
    if (!(error instanceof ReportInputError)) throw error
    return { exit: 2, error: { message: error.message, code: error.code } }
  }

  io.stdout.write(
    options.format === 'json'
      ? `${JSON.stringify(report, null, 2)}\n`
      : renderA11yReportMarkdown(report),
  )

  if (report.status === 'not-assessed') {
    return {
      exit: 2,
      reported: true,
      error: {
        message: report.notAssessedReason ?? 'No code assessment was recorded',
        code: 'not-assessed',
      },
    }
  }

  return { exit: 0 }
}

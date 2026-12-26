/**
 * Report aggregator and human-review rubric generator for the AI screen
 * accessibility benchmark (#3044).
 *
 * Reads `<runDir>/trials/*.json`, verifies the locked `tasksDigest()`, and
 * writes:
 *   - `<runDir>/summary.json`
 *   - `<runDir>/summary.md`
 *   - `<runDir>/human-review.json` (preserving any completed manual reviews)
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { TASKS, tasksDigest } from './tasks.mjs'

const TASK_BY_ID = new Map(TASKS.map((t) => [t.id, t]))

function median(values) {
  const nums = values
    .filter((v) => typeof v === 'number' && Number.isFinite(v))
    .sort((a, b) => a - b)
  if (nums.length === 0) return null
  const mid = Math.floor(nums.length / 2)
  return nums.length % 2 === 0 ? (nums[mid - 1] + nums[mid]) / 2 : nums[mid]
}

function mean(values) {
  const nums = values.filter((v) => typeof v === 'number' && Number.isFinite(v))
  if (nums.length === 0) return null
  return nums.reduce((acc, v) => acc + v, 0) / nums.length
}

function sum(values) {
  return values
    .filter((v) => typeof v === 'number' && Number.isFinite(v))
    .reduce((acc, v) => acc + v, 0)
}

function fmt(value, digits = 1) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return Number.isInteger(value) ? String(value) : value.toFixed(digits)
}

function summarizeGroup(trials, platform) {
  const rendered = trials.filter((t) => t.evaluation?.rendered)
  const compiled = trials.filter((t) => t.evaluation?.compiled)
  const funcPassed = sum(trials.map((t) => t.evaluation?.functionalPassed ?? 0))
  const funcTotal = sum(trials.map((t) => t.evaluation?.functionalTotal ?? 0))

  const base = {
    trials: trials.length,
    compiled: compiled.length,
    rendered: rendered.length,
    functionalPassed: funcPassed,
    functionalTotal: funcTotal,
    functionalRate: funcTotal > 0 ? funcPassed / funcTotal : null,
    medianDurationMs: median(trials.map((t) => t.agent?.durationMs)),
    meanDurationMs: mean(trials.map((t) => t.agent?.durationMs)),
    medianTurns: median(trials.map((t) => t.agent?.numTurns)),
    totalInputTokens: sum(trials.map((t) => t.agent?.inputTokens)),
    totalOutputTokens: sum(trials.map((t) => t.agent?.outputTokens)),
    totalCacheReadTokens: sum(trials.map((t) => t.agent?.cacheReadTokens)),
    totalCostUsd: sum(trials.map((t) => t.agent?.costUsd)),
    medianScreenLines: median(trials.map((t) => t.screen?.lines)),
    medianPrimaryIssues: median(rendered.map((t) => t.evaluation?.summary?.totalPrimaryIssues)),
    meanPrimaryIssues: mean(rendered.map((t) => t.evaluation?.summary?.totalPrimaryIssues)),
    totalPrimaryIssues: sum(rendered.map((t) => t.evaluation?.summary?.totalPrimaryIssues)),
  }

  if (platform === 'web') {
    const ruleFrequency = {}
    for (const t of rendered) {
      for (const id of t.evaluation?.summary?.axeWcagViolationRules ?? []) {
        ruleFrequency[id] = (ruleFrequency[id] ?? 0) + 1
      }
    }
    return {
      ...base,
      web: {
        medianAxeWcagNodes: median(
          rendered.map((t) => t.evaluation?.summary?.axeWcagViolationNodes),
        ),
        meanAxeWcagNodes: mean(rendered.map((t) => t.evaluation?.summary?.axeWcagViolationNodes)),
        totalAxeWcagNodes: sum(rendered.map((t) => t.evaluation?.summary?.axeWcagViolationNodes)),
        totalAxeBestPracticeNodes: sum(
          rendered.map((t) => t.evaluation?.summary?.axeBestPracticeViolationNodes),
        ),
        totalUnreachableControls: sum(
          rendered.map((t) => t.evaluation?.summary?.unreachableControlsCount),
        ),
        totalMissingFocusIndicators: sum(
          rendered.map((t) => t.evaluation?.summary?.missingFocusIndicatorsCount),
        ),
        totalKeyboardTraps: sum(rendered.map((t) => t.evaluation?.summary?.keyboardTrapsCount)),
        totalDialogKeyboardIssues: sum(
          rendered.map((t) => t.evaluation?.summary?.dialogKeyboardIssuesCount),
        ),
        wcagRuleFrequency: ruleFrequency,
      },
    }
  }

  const ruleTotals = {}
  for (const t of rendered) {
    for (const [rule, count] of Object.entries(t.evaluation?.summary?.countsByRule ?? {})) {
      ruleTotals[rule] = (ruleTotals[rule] ?? 0) + count
    }
  }
  return {
    ...base,
    native: {
      medianFindings: median(rendered.map((t) => t.evaluation?.summary?.totalFindings)),
      meanFindings: mean(rendered.map((t) => t.evaluation?.summary?.totalFindings)),
      totalFindings: sum(rendered.map((t) => t.evaluation?.summary?.totalFindings)),
      countsByRule: ruleTotals,
    },
  }
}

function buildPairedComparisons(trials) {
  const byKey = new Map()
  for (const trial of trials) {
    const key = `${trial.provider}\0${trial.platform}\0${trial.taskId}\0${trial.repeat}`
    const pair = byKey.get(key) ?? {
      provider: trial.provider,
      platform: trial.platform,
      taskId: trial.taskId,
      repeat: trial.repeat,
    }
    pair[trial.arm] = trial
    byKey.set(key, pair)
  }

  const buckets = new Map()
  for (const pair of byKey.values()) {
    if (!pair.plain || !pair.hozo) continue
    const bucketKey = `${pair.provider}:${pair.platform}`
    const bucket = buckets.get(bucketKey) ?? {
      provider: pair.provider,
      platform: pair.platform,
      pairedCells: 0,
      bothRendered: 0,
      onlyPlainRendered: 0,
      onlyHozoRendered: 0,
      neitherRendered: 0,
      hozoFewerIssues: 0,
      plainFewerIssues: 0,
      tiedIssues: 0,
      deltas: [],
    }
    bucket.pairedCells += 1
    const plainOk = Boolean(pair.plain.evaluation?.rendered)
    const hozoOk = Boolean(pair.hozo.evaluation?.rendered)
    if (plainOk && hozoOk) {
      bucket.bothRendered += 1
      const pScore = pair.plain.evaluation.summary.totalPrimaryIssues
      const hScore = pair.hozo.evaluation.summary.totalPrimaryIssues
      const delta = hScore - pScore // negative means Hozo had fewer issues
      bucket.deltas.push(delta)
      if (delta < 0) bucket.hozoFewerIssues += 1
      else if (delta > 0) bucket.plainFewerIssues += 1
      else bucket.tiedIssues += 1
    } else if (plainOk) {
      bucket.onlyPlainRendered += 1
    } else if (hozoOk) {
      bucket.onlyHozoRendered += 1
    } else {
      bucket.neitherRendered += 1
    }
    buckets.set(bucketKey, bucket)
  }

  return [...buckets.values()].map((b) => ({
    ...b,
    medianDeltaHozoMinusPlain: median(b.deltas),
    meanDeltaHozoMinusPlain: mean(b.deltas),
  }))
}

function buildHumanReviewTemplate(trials, existingPath) {
  const existing = new Map()
  if (existsSync(existingPath)) {
    try {
      const parsed = JSON.parse(readFileSync(existingPath, 'utf8'))
      for (const item of parsed.entries ?? []) {
        existing.set(item.trialId, item)
      }
    } catch {
      // Overwrite corrupted template cleanly.
    }
  }

  const entries = trials.map((trial) => {
    const prior = existing.get(trial.trialId)
    if (prior) return prior
    const task = TASK_BY_ID.get(trial.taskId)
    return {
      trialId: trial.trialId,
      provider: trial.provider,
      platform: trial.platform,
      arm: trial.arm,
      taskId: trial.taskId,
      repeat: trial.repeat,
      screenFile: trial.screen?.file ?? null,
      status: 'pending',
      checks: (task?.humanReviewFocus ?? []).map((prompt) => ({
        criterion: prompt,
        verdict: 'pending',
        notes: '',
      })),
      additionalAccessibilityIssues: [],
      overallNotes: '',
    }
  })

  return {
    schema: 1,
    tasksDigest: tasksDigest(),
    totalTrials: entries.length,
    completedReviews: entries.filter((e) => e.status === 'completed').length,
    entries,
  }
}

function renderMarkdownSummary(summary) {
  const lines = [
    '# AI-Written Screen Accessibility Benchmark — Run Summary',
    '',
    `- **Locked task digest:** \`${summary.expectedTasksDigest}\` (${summary.digestVerified ? 'verified' : 'MISMATCH'})`,
    `- **Trials aggregated:** ${summary.totalTrials}`,
    '',
    '## Results by provider, platform, and arm',
    '',
    '| Provider | Platform | Arm | Compiled | Rendered | Functional | Median primary issues | Mean primary issues | Total primary issues | Median time (s) | Median LOC |',
    '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ]

  for (const row of summary.byProviderPlatformArm) {
    const func =
      row.functionalTotal > 0
        ? `${row.functionalPassed}/${row.functionalTotal} (${Math.round((row.functionalRate ?? 0) * 100)}%)`
        : '—'
    lines.push(
      `| ${row.provider} | ${row.platform} | ${row.arm} | ${row.compiled}/${row.trials} | ${row.rendered}/${row.trials} | ${func} | ${fmt(row.medianPrimaryIssues)} | ${fmt(row.meanPrimaryIssues)} | ${row.totalPrimaryIssues} | ${fmt(row.medianDurationMs !== null ? row.medianDurationMs / 1000 : null)} | ${fmt(row.medianScreenLines, 0)} |`,
    )
  }

  if (summary.pairedComparisons.length > 0) {
    lines.push(
      '',
      '## Paired comparison (same model, task, repeat: `hozo` minus `plain`)',
      '',
      '| Provider | Platform | Paired cells | Both rendered | Hozo fewer | Tied | Plain fewer | Median delta (hozo - plain) |',
      '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    )
    for (const pair of summary.pairedComparisons) {
      lines.push(
        `| ${pair.provider} | ${pair.platform} | ${pair.pairedCells} | ${pair.bothRendered} | ${pair.hozoFewerIssues} | ${pair.tiedIssues} | ${pair.plainFewerIssues} | ${fmt(pair.medianDeltaHozoMinusPlain)} |`,
      )
    }
  }

  const webRows = summary.byProviderPlatformArm.filter((r) => r.platform === 'web')
  if (webRows.length > 0) {
    lines.push(
      '',
      '## Web breakdown (axe-core WCAG + real keyboard walk)',
      '',
      '| Provider | Arm | axe WCAG nodes | axe best-practice nodes | Tab-unreachable controls | Missing focus indicators | Keyboard traps | Dialog keyboard issues |',
      '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    )
    for (const r of webRows) {
      lines.push(
        `| ${r.provider} | ${r.arm} | ${r.web.totalAxeWcagNodes} | ${r.web.totalAxeBestPracticeNodes} | ${r.web.totalUnreachableControls} | ${r.web.totalMissingFocusIndicators} | ${r.web.totalKeyboardTraps} | ${r.web.totalDialogKeyboardIssues} |`,
      )
    }
  }

  const nativeRows = summary.byProviderPlatformArm.filter((r) => r.platform === 'native')
  if (nativeRows.length > 0) {
    lines.push(
      '',
      '## React Native breakdown (neutral host tree auditor)',
      '',
      '| Provider | Arm | Total findings | Top triggered rules |',
      '| --- | --- | ---: | --- |',
    )
    for (const r of nativeRows) {
      const topRules = Object.entries(r.native.countsByRule)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([rule, count]) => `\`${rule}\` (${count})`)
        .join(', ')
      lines.push(`| ${r.provider} | ${r.arm} | ${r.native.totalFindings} | ${topRules || 'none'} |`)
    }
  }

  lines.push(
    '',
    '## Scope & limitations',
    '',
    '- Web checks run `axe-core` in light and dark colour schemes plus a real Chromium `Tab`/`Escape` keyboard walk.',
    '- React Native checks run against a neutral React Native host stand-in in Node (`react-test-renderer`), not a physical iOS/Android device.',
    '- Automated checks do not catch every accessibility problem; see `human-review.json` for the per-trial manual review checklist.',
    '',
  )

  return lines.join('\n')
}

/**
 * Aggregates trial JSON files inside `runDir` and writes `summary.json`,
 * `summary.md`, and `human-review.json`.
 */
export function generateReport(runDir) {
  const trialsDir = path.join(runDir, 'trials')
  if (!existsSync(trialsDir)) {
    throw new Error(`[report] no trials directory found at ${trialsDir}`)
  }

  const trialFiles = readdirSync(trialsDir)
    .filter((name) => name.endsWith('.json'))
    .sort()
  const trials = trialFiles.map((name) =>
    JSON.parse(readFileSync(path.join(trialsDir, name), 'utf8')),
  )

  const expectedDigest = tasksDigest()
  const mismatchedDigests = trials
    .filter((t) => t.tasksDigest !== expectedDigest)
    .map((t) => ({ trialId: t.trialId, digest: t.tasksDigest }))

  const groups = new Map()
  for (const trial of trials) {
    const key = `${trial.provider}\0${trial.platform}\0${trial.arm}`
    const list = groups.get(key) ?? []
    list.push(trial)
    groups.set(key, list)
  }

  const byProviderPlatformArm = [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => {
      const [provider, platform, arm] = key.split('\0')
      return {
        provider,
        platform,
        arm,
        ...summarizeGroup(list, platform),
      }
    })

  const pairedComparisons = buildPairedComparisons(trials)

  const summary = {
    schema: 1,
    generatedAt: new Date().toISOString(),
    expectedTasksDigest: expectedDigest,
    digestVerified: mismatchedDigests.length === 0,
    mismatchedDigests,
    totalTrials: trials.length,
    byProviderPlatformArm,
    pairedComparisons,
  }

  const summaryJsonPath = path.join(runDir, 'summary.json')
  const summaryMdPath = path.join(runDir, 'summary.md')
  const humanReviewPath = path.join(runDir, 'human-review.json')

  writeFileSync(summaryJsonPath, `${JSON.stringify(summary, null, 2)}\n`)
  writeFileSync(summaryMdPath, renderMarkdownSummary(summary))
  const review = buildHumanReviewTemplate(trials, humanReviewPath)
  writeFileSync(humanReviewPath, `${JSON.stringify(review, null, 2)}\n`)

  return { summary, summaryJsonPath, summaryMdPath, humanReviewPath }
}

const isDirect =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (isDirect) {
  const targetDir = process.argv[2]
  if (!targetDir) {
    console.error('Usage: node scripts/ai-a11y-benchmark/report.mjs <run-dir>')
    process.exit(2)
  }
  const { summary, summaryMdPath } = generateReport(path.resolve(targetDir))
  console.log(
    `[report] aggregated ${summary.totalTrials} trial(s) -> ${summaryMdPath} (digestVerified=${summary.digestVerified})`,
  )
}

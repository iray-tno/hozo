/**
 * Serial (concurrency = 1) CLI benchmark runner for #3044.
 *
 * Drives local installed `claude` and/or `codex` CLIs in isolated workspaces
 * (outside this repo's AGENTS.md tree) across Web and React Native plain/Hozo
 * arms, then scores every generated screen with independent evaluators.
 *
 * Usage:
 *   node scripts/ai-a11y-benchmark/run.mjs --dry-run
 *   node scripts/ai-a11y-benchmark/run.mjs --provider claude --platform both --arm both --repeats 3
 */

import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { evaluateNativeWorkspace } from './eval-native.mjs'
import { evaluateWebWorkspace } from './eval-web.mjs'
import { generateReport } from './report.mjs'
import { selectTasks, TASKS, tasksDigest } from './tasks.mjs'
import { buildAgentPrompt, createWorkspace, REPO_ROOT } from './workspaces.mjs'

const VALID_PROVIDERS = new Set(['claude', 'codex'])
const VALID_PLATFORMS = new Set(['web', 'native'])
const VALID_ARMS = new Set(['plain', 'hozo'])

export function parseArgs(argv) {
  const opts = {
    providers: ['claude', 'codex'],
    platforms: ['web', 'native'],
    arms: ['plain', 'hozo'],
    taskIds: [],
    repeats: 3,
    model: null,
    timeoutMs: 300000,
    outDir: null,
    reevalDir: null,
    dryRun: false,
    resume: false,
    keepWorkspaces: false,
  }

  const expandList = (raw, valid, flag) => {
    if (raw === 'both' || raw === 'all') return [...valid]
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    for (const p of parts) {
      if (!valid.has(p)) {
        throw new Error(
          `Invalid value "${p}" for ${flag}. Expected one of: ${[...valid].join(', ')}, both`,
        )
      }
    }
    return parts
  }

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`Missing value for ${arg}`)
      i += 1
      return argv[i]
    }
    if (arg === '--provider') opts.providers = expandList(next(), VALID_PROVIDERS, '--provider')
    else if (arg === '--platform')
      opts.platforms = expandList(next(), VALID_PLATFORMS, '--platform')
    else if (arg === '--arm') opts.arms = expandList(next(), VALID_ARMS, '--arm')
    else if (arg === '--tasks')
      opts.taskIds = next()
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    else if (arg === '--repeats') {
      const n = Number.parseInt(next(), 10)
      if (!Number.isInteger(n) || n < 1) throw new Error('--repeats must be a positive integer')
      opts.repeats = n
    } else if (arg === '--model') opts.model = next()
    else if (arg === '--timeout-ms') {
      const ms = Number.parseInt(next(), 10)
      if (!Number.isInteger(ms) || ms < 1000) throw new Error('--timeout-ms must be >= 1000')
      opts.timeoutMs = ms
    } else if (arg === '--out') opts.outDir = path.resolve(next())
    else if (arg === '--reeval') opts.reevalDir = path.resolve(next())
    else if (arg === '--dry-run') opts.dryRun = true
    else if (arg === '--resume') opts.resume = true
    else if (arg === '--keep-workspaces') opts.keepWorkspaces = true
    else if (arg === '--help' || arg === '-h') {
      opts.help = true
    } else {
      throw new Error(`Unknown option: ${arg}`)
    }
  }

  return opts
}

/**
 * Builds the isolated CLI invocation for `claude` or `codex`.
 *
 * Isolation controls:
 * - `claude`: `--safe-mode` (ignores personal CLAUDE.md, skills, hooks, plugins,
 *   auto-memory while preserving OAuth auth) + `--no-session-persistence`.
 * - `codex`: `exec --ephemeral --ignore-user-config --ignore-rules
 *   --skip-git-repo-check -s workspace-write`.
 */
export function buildProviderInvocation({
  provider,
  workspaceDir,
  prompt,
  model,
  lastMessagePath,
}) {
  if (provider === 'claude') {
    const args = [
      '-p',
      '--output-format',
      'json',
      '--no-session-persistence',
      '--safe-mode',
      '--permission-mode',
      'acceptEdits',
      '--allowedTools',
      'Read,Edit,Write,Glob,Grep,Bash',
    ]
    if (model) args.push('--model', model)
    return {
      command: 'claude',
      args,
      cwd: workspaceDir,
      input: prompt,
    }
  }

  if (provider === 'codex') {
    const args = [
      'exec',
      '--json',
      '--ephemeral',
      '--ignore-user-config',
      '--ignore-rules',
      '--no-read-memories',
      '--skip-git-repo-check',
      '--approve-for-me',
      '-C',
      workspaceDir,
    ]
    if (lastMessagePath) args.push('-o', lastMessagePath)
    if (model) args.push('--model', model)
    args.push('-')
    return {
      command: 'codex',
      args,
      cwd: workspaceDir,
      input: prompt,
    }
  }

  throw new Error(`Unsupported provider: ${provider}`)
}

export function parseClaudeOutput(stdout) {
  const trimmed = (stdout ?? '').trim()
  if (!trimmed) return { ok: false, raw: null }
  let parsed = null
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    // Fallback: parse last JSON line if extra non-JSON output preceded it.
    const lines = trimmed.split(/\r?\n/).reverse()
    for (const line of lines) {
      try {
        parsed = JSON.parse(line)
        break
      } catch {
        // continue
      }
    }
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, raw: null }
  const usage = parsed.usage ?? {}
  return {
    ok: !parsed.is_error,
    errorMessage: parsed.is_error
      ? (parsed.result ?? parsed.terminal_reason ?? 'claude error')
      : null,
    rateLimited:
      parsed.api_error_status === 429 ||
      parsed.api_error_type === 'rate_limit_error' ||
      parsed.api_error === 'usage_limit_reached',
    durationMs: parsed.duration_ms ?? null,
    numTurns: parsed.num_turns ?? null,
    costUsd: parsed.total_cost_usd ?? null,
    inputTokens: usage.input_tokens ?? null,
    outputTokens: usage.output_tokens ?? null,
    cacheReadTokens: usage.cache_read_input_tokens ?? null,
    cacheCreationTokens: usage.cache_creation_input_tokens ?? null,
    models: parsed.modelUsage ? Object.keys(parsed.modelUsage) : [],
    raw: parsed,
  }
}

export function parseCodexOutput(stdout) {
  const lines = (stdout ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  let turns = 0
  let inputTokens = 0
  let cachedInputTokens = 0
  let outputTokens = 0
  let hasUsage = false
  let errorMessage = null

  for (const line of lines) {
    let evt
    try {
      evt = JSON.parse(line)
    } catch {
      continue
    }
    if (evt.type === 'turn.completed') {
      turns += 1
      if (evt.usage) {
        hasUsage = true
        inputTokens += Number(evt.usage.input_tokens) || 0
        cachedInputTokens += Number(evt.usage.cached_input_tokens) || 0
        outputTokens += Number(evt.usage.output_tokens) || 0
      }
    } else if (evt.type === 'error' || evt.type === 'turn.failed') {
      errorMessage = evt.message ?? evt.error?.message ?? 'codex turn failed'
    }
  }

  return {
    ok: errorMessage === null,
    errorMessage,
    numTurns: turns || null,
    costUsd: null,
    inputTokens: hasUsage ? inputTokens : null,
    outputTokens: hasUsage ? outputTokens : null,
    cacheReadTokens: hasUsage ? cachedInputTokens : null,
    cacheCreationTokens: null,
    models: [],
  }
}

export function expandPlan(opts) {
  const tasks = selectTasks(opts.taskIds)
  const cells = []
  for (const provider of opts.providers) {
    for (const platform of opts.platforms) {
      for (const task of tasks) {
        for (let repeat = 1; repeat <= opts.repeats; repeat++) {
          for (const arm of opts.arms) {
            cells.push({
              trialId: `${provider}__${platform}__${arm}__${task.id}__r${repeat}`,
              provider,
              platform,
              arm,
              task,
              repeat,
            })
          }
        }
      }
    }
  }
  return cells
}

function resolveCliExecutable(cmd) {
  if (process.platform !== 'win32') return cmd
  const found = spawnSync('where.exe', [cmd], { encoding: 'utf8', timeout: 5000 })
  if (found.status !== 0) return cmd
  const lines = (found.stdout ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  // Prefer native `.exe` over `.cmd`/extensionless shims so spawnSync runs without shell:true.
  return lines.find((l) => /\.exe$/i.test(l)) ?? lines[0] ?? cmd
}

function commandVersion(cmd) {
  const exe = resolveCliExecutable(cmd)
  const isCmdShim = process.platform === 'win32' && /\.(?:cmd|bat)$/i.test(exe)
  const res = isCmdShim
    ? spawnSync('cmd.exe', ['/d', '/s', '/c', exe, '--version'], {
        encoding: 'utf8',
        timeout: 10000,
      })
    : spawnSync(exe, ['--version'], {
        encoding: 'utf8',
        timeout: 10000,
      })
  if (res.status !== 0) return null
  return `${res.stdout ?? ''}${res.stderr ?? ''}`.trim().split(/\r?\n/)[0] ?? null
}

function gitHeadSha() {
  const res = spawnSync('git', ['rev-parse', 'HEAD'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    timeout: 5000,
  })
  return res.status === 0 ? res.stdout.trim() : null
}

function runProviderCli(invocation, timeoutMs) {
  const started = Date.now()
  const exe = resolveCliExecutable(invocation.command)
  const isCmdShim = process.platform === 'win32' && /\.(?:cmd|bat)$/i.test(exe)
  const res = isCmdShim
    ? spawnSync('cmd.exe', ['/d', '/s', '/c', exe, ...invocation.args], {
        cwd: invocation.cwd,
        input: invocation.input,
        encoding: 'utf8',
        timeout: timeoutMs,
        maxBuffer: 32 * 1024 * 1024,
      })
    : spawnSync(exe, invocation.args, {
        cwd: invocation.cwd,
        input: invocation.input,
        encoding: 'utf8',
        timeout: timeoutMs,
        maxBuffer: 32 * 1024 * 1024,
      })
  const elapsedMs = Date.now() - started
  return {
    status: res.status,
    signal: res.signal,
    timedOut: res.error?.code === 'ETIMEDOUT',
    error: res.error ? res.error.message : null,
    stdout: res.stdout ?? '',
    stderr: res.stderr ?? '',
    elapsedMs,
  }
}

function printHelp() {
  console.log(`Usage: node scripts/ai-a11y-benchmark/run.mjs [options]

Options:
  --provider <claude|codex|both>   Model CLI(s) to run (default: both)
  --platform <web|native|both>     Target platform(s) (default: both)
  --arm <plain|hozo|both>          Arm(s) to compare (default: both)
  --tasks <id1,id2,...>            Subset of locked task IDs (default: all 12)
  --repeats <N>                    Repeats per cell (default: 3)
  --model <name>                   Optional model override passed to CLI
  --timeout-ms <ms>                Per-trial timeout in ms (default: 300000)
  --out <dir>                      Output directory (default: artifacts/measurements/ai-a11y/<timestamp>)
  --reeval <dir>                   Re-score all saved screens in <dir> with the current evaluators (no model calls)
  --resume                         Skip trials whose result JSON already exists in --out
  --keep-workspaces                Keep temporary workspaces after evaluation
  --dry-run                        Verify plan, task digest, and CLI invocations without calling models
`)
}

const STARTER_SRC_FILES = new Set(['main.tsx', 'theme.css', 'vite-env.d.ts'])

function collectExtraSrcFiles(srcDir, prefix = '') {
  const out = []
  if (!existsSync(srcDir)) return out
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      out.push(...collectExtraSrcFiles(path.join(srcDir, entry.name), rel))
    } else if (!STARTER_SRC_FILES.has(rel)) {
      out.push(rel)
    }
  }
  return out
}

async function reevalRunDir(runDir) {
  const trialsDir = path.join(runDir, 'trials')
  if (!existsSync(trialsDir)) {
    throw new Error(`[ai-a11y-benchmark] no trials directory found at ${trialsDir}`)
  }
  const taskById = new Map(TASKS.map((t) => [t.id, t]))
  const files = readdirSync(trialsDir)
    .filter((name) => name.endsWith('.json'))
    .sort()
  console.log(`[ai-a11y-benchmark] re-evaluating ${files.length} saved trial(s) in ${runDir} ...`)
  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    const trialPath = path.join(trialsDir, file)
    const record = JSON.parse(readFileSync(trialPath, 'utf8'))
    const task = taskById.get(record.taskId)
    const screenPath = path.join(runDir, record.screen.file)
    const screenCode = readFileSync(screenPath, 'utf8')
    const workspaceDir = createWorkspace({ platform: record.platform, arm: record.arm })
    try {
      writeFileSync(path.join(workspaceDir, 'src/Screen.tsx'), screenCode)
      const extraDir = path.join(runDir, 'screens', record.trialId)
      if (existsSync(extraDir)) {
        for (const rel of collectExtraSrcFiles(extraDir)) {
          const dest = path.join(workspaceDir, 'src', rel)
          mkdirSync(path.dirname(dest), { recursive: true })
          writeFileSync(dest, readFileSync(path.join(extraDir, rel), 'utf8'))
        }
      }
      const evaluation =
        record.platform === 'web'
          ? await evaluateWebWorkspace(workspaceDir, task)
          : await evaluateNativeWorkspace(workspaceDir, record.arm, task)
      record.evaluation = evaluation
      record.reevaluatedAt = new Date().toISOString()
      writeFileSync(trialPath, `${JSON.stringify(record, null, 2)}\n`)
      const primary = evaluation.summary?.totalPrimaryIssues ?? 'n/a'
      console.log(
        `[${i + 1}/${files.length}] ${record.trialId} -> compiled=${evaluation.compiled} rendered=${evaluation.rendered} func=${evaluation.functionalPassed}/${evaluation.functionalTotal} primaryIssues=${primary}`,
      )
    } finally {
      rmSync(workspaceDir, { recursive: true, force: true })
    }
  }
  const { summaryMdPath } = generateReport(runDir)
  console.log(`[ai-a11y-benchmark] re-evaluation complete. Summary written to ${summaryMdPath}`)
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (opts.help) {
    printHelp()
    return
  }

  if (opts.reevalDir) {
    await reevalRunDir(opts.reevalDir)
    return
  }

  const plan = expandPlan(opts)
  const digest = tasksDigest()
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const outDir = opts.outDir ?? path.join(REPO_ROOT, 'artifacts/measurements/ai-a11y', timestamp)

  const cliVersions = Object.fromEntries(opts.providers.map((p) => [p, commandVersion(p)]))

  if (opts.dryRun) {
    console.log(`[ai-a11y-benchmark] DRY RUN (concurrency=1, zero model calls)`)
    console.log(`  tasksDigest: ${digest}`)
    console.log(`  gitSha:      ${gitHeadSha() ?? 'unknown'}`)
    console.log(`  outDir:      ${outDir}`)
    console.log(`  totalTrials: ${plan.length}`)
    console.log(`  cliVersions: ${JSON.stringify(cliVersions)}`)
    const sample = plan[0]
    if (sample) {
      const sampleWs = createWorkspace({ platform: sample.platform, arm: sample.arm })
      try {
        const prompt = buildAgentPrompt(sample.task, {
          platform: sample.platform,
          arm: sample.arm,
        })
        for (const provider of opts.providers) {
          const inv = buildProviderInvocation({
            provider,
            workspaceDir: sampleWs,
            prompt,
            model: opts.model,
            lastMessagePath: path.join(sampleWs, '.last-message.txt'),
          })
          console.log(`  sample[${provider}]: ${inv.command} ${inv.args.join(' ')}`)
        }
      } finally {
        rmSync(sampleWs, { recursive: true, force: true })
      }
    }
    return
  }

  for (const [provider, version] of Object.entries(cliVersions)) {
    if (!version) {
      throw new Error(
        `[ai-a11y-benchmark] CLI "${provider}" was not found on PATH. Install it or narrow --provider.`,
      )
    }
  }

  mkdirSync(path.join(outDir, 'trials'), { recursive: true })
  mkdirSync(path.join(outDir, 'screens'), { recursive: true })
  mkdirSync(path.join(outDir, 'logs'), { recursive: true })

  const manifest = {
    schema: 1,
    startedAt: new Date().toISOString(),
    gitSha: gitHeadSha(),
    tasksDigest: digest,
    concurrency: 1,
    cliVersions,
    options: {
      providers: opts.providers,
      platforms: opts.platforms,
      arms: opts.arms,
      taskIds: opts.taskIds,
      repeats: opts.repeats,
      model: opts.model,
      timeoutMs: opts.timeoutMs,
    },
    plannedTrials: plan.length,
  }
  writeFileSync(path.join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)

  for (let idx = 0; idx < plan.length; idx++) {
    const cell = plan[idx]
    const trialPath = path.join(outDir, 'trials', `${cell.trialId}.json`)
    if (opts.resume && existsSync(trialPath)) {
      console.log(`[${idx + 1}/${plan.length}] skipping completed ${cell.trialId}`)
      continue
    }

    console.log(`[${idx + 1}/${plan.length}] running ${cell.trialId} ...`)
    const workspaceDir = createWorkspace({ platform: cell.platform, arm: cell.arm })
    const lastMessagePath = path.join(workspaceDir, '.codex-last-message.txt')

    try {
      const prompt = buildAgentPrompt(cell.task, { platform: cell.platform, arm: cell.arm })
      const invocation = buildProviderInvocation({
        provider: cell.provider,
        workspaceDir,
        prompt,
        model: opts.model,
        lastMessagePath,
      })

      const cliRun = runProviderCli(invocation, opts.timeoutMs)
      const parsed =
        cell.provider === 'claude'
          ? parseClaudeOutput(cliRun.stdout)
          : parseCodexOutput(cliRun.stdout)

      const logRel = `logs/${cell.trialId}.log`
      writeFileSync(
        path.join(outDir, logRel),
        `=== STDOUT ===\n${cliRun.stdout}\n=== STDERR ===\n${cliRun.stderr}\n`,
      )

      // Abort immediately on provider auth/rate-limit/infrastructure errors so
      // untouched starter templates are never recorded as benchmark trials.
      const providerError = cliRun.error ?? (!parsed.ok ? parsed.errorMessage : null)
      if (
        !cliRun.timedOut &&
        (parsed.rateLimited ||
          (providerError &&
            /authenticate|auth login|usage limit|rate limit|hit your .*limit|5-hour limit|quota|expired/i.test(
              providerError,
            )))
      ) {
        throw new Error(
          `[ai-a11y-benchmark] ${cell.provider} failed before completing ${cell.trialId}: ${providerError}`,
        )
      }

      const screenSourcePath = path.join(workspaceDir, 'src/Screen.tsx')
      const screenCode = existsSync(screenSourcePath) ? readFileSync(screenSourcePath, 'utf8') : ''
      const screenRel = `screens/${cell.trialId}.tsx`
      writeFileSync(path.join(outDir, screenRel), screenCode)
      const extraFiles = collectExtraSrcFiles(path.join(workspaceDir, 'src')).filter(
        (rel) => rel !== 'Screen.tsx',
      )
      if (extraFiles.length > 0) {
        const extraRoot = path.join(outDir, 'screens', cell.trialId)
        for (const rel of extraFiles) {
          const dest = path.join(extraRoot, rel)
          mkdirSync(path.dirname(dest), { recursive: true })
          writeFileSync(dest, readFileSync(path.join(workspaceDir, 'src', rel), 'utf8'))
        }
      }

      const evaluation =
        cell.platform === 'web'
          ? await evaluateWebWorkspace(workspaceDir, cell.task)
          : await evaluateNativeWorkspace(workspaceDir, cell.arm, cell.task)

      const record = {
        schema: 1,
        trialId: cell.trialId,
        completedAt: new Date().toISOString(),
        tasksDigest: digest,
        provider: cell.provider,
        providerVersion: cliVersions[cell.provider],
        platform: cell.platform,
        arm: cell.arm,
        taskId: cell.task.id,
        repeat: cell.repeat,
        agent: {
          exitStatus: cliRun.status,
          timedOut: cliRun.timedOut,
          error: cliRun.error ?? parsed.errorMessage ?? null,
          durationMs: parsed.durationMs ?? cliRun.elapsedMs,
          wallClockMs: cliRun.elapsedMs,
          numTurns: parsed.numTurns,
          inputTokens: parsed.inputTokens,
          outputTokens: parsed.outputTokens,
          cacheReadTokens: parsed.cacheReadTokens,
          cacheCreationTokens: parsed.cacheCreationTokens,
          costUsd: parsed.costUsd,
          models: parsed.models ?? [],
          logFile: logRel,
        },
        screen: {
          file: screenRel,
          lines: screenCode ? screenCode.split(/\r?\n/).length : 0,
          bytes: Buffer.byteLength(screenCode, 'utf8'),
        },
        evaluation,
      }

      writeFileSync(trialPath, `${JSON.stringify(record, null, 2)}\n`)
      const primary = evaluation.summary?.totalPrimaryIssues ?? 'n/a'
      console.log(
        `  -> compiled=${evaluation.compiled} rendered=${evaluation.rendered} func=${evaluation.functionalPassed}/${evaluation.functionalTotal} primaryIssues=${primary} (${Math.round(cliRun.elapsedMs / 1000)}s)`,
      )
    } finally {
      if (!opts.keepWorkspaces) {
        rmSync(workspaceDir, { recursive: true, force: true })
      }
    }
  }

  const { summaryMdPath } = generateReport(outDir)
  console.log(`[ai-a11y-benchmark] complete. Summary written to ${summaryMdPath}`)
}

const isDirect =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (isDirect) {
  await main()
}

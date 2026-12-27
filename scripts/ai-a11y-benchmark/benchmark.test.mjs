/**
 * Self-tests for the #3044 AI screen accessibility benchmark harness.
 *
 * Verifies:
 *   1. Locked task set integrity (12 tasks, SHA-256 matches protocol doc, zero
 *      accessibility or framework terminology in prompts).
 *   2. CLI runner isolation flags (`claude --safe-mode`, `codex --ephemeral
 *      --ignore-user-config --ignore-rules`) and output parsers.
 *   3. Report aggregation & human review rubric generation.
 *   4. Independent Web evaluator (`eval-web.mjs`) catches seeded WCAG + keyboard
 *      bugs and passes clean screens on BOTH `web-plain` and `web-hozo`.
 *   5. Independent React Native evaluator (`eval-native.mjs`) catches all 9
 *      seeded RN a11y bugs and passes clean screens on BOTH `native-plain` and
 *      `native-hozo`.
 */

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import { evaluateNativeWorkspace } from './eval-native.mjs'
import { evaluateWebWorkspace, findBrowserExecutable } from './eval-web.mjs'
import { generateReport } from './report.mjs'
import {
  buildProviderInvocation,
  expandPlan,
  parseArgs,
  parseClaudeOutput,
  parseCodexOutput,
} from './run.mjs'
import { selectTasks, TASKS, tasksDigest } from './tasks.mjs'
import { buildAgentPrompt, createWorkspace, REPO_ROOT } from './workspaces.mjs'

const EXPECTED_LOCKED_DIGEST = '35880b2c87b256c42fb21dc5ee2693f64e6a591056a036cb762624b98d97556c'

describe('locked task set & protocol integrity', () => {
  it('has 12 unique tasks matching the pre-registered SHA-256 digest', () => {
    assert.equal(TASKS.length, 12)
    assert.equal(new Set(TASKS.map((t) => t.id)).size, 12)
    assert.equal(tasksDigest(), EXPECTED_LOCKED_DIGEST)

    const protocolDoc = readFileSync(
      path.join(REPO_ROOT, 'docs/measurements/ai-a11y-benchmark-protocol.md'),
      'utf8',
    )
    assert.ok(
      protocolDoc.includes(EXPECTED_LOCKED_DIGEST),
      'protocol document must commit the exact tasksDigest()',
    )
  })

  it('contains zero accessibility jargon or framework names in task prompts', () => {
    const forbidden =
      /\b(aria|wcag|a11y|accessibility|accessible|screen reader|voiceover|talkback|nvda|tabindex|live region|landmark|focus ring|contrast ratio|hozo|tailwind|react|expo|metro|vite)\b/i
    for (const task of TASKS) {
      assert.doesNotMatch(
        task.prompt,
        forbidden,
        `Task "${task.id}" prompt must stay in product-owner language`,
      )
      assert.ok(task.humanReviewFocus.length >= 2, `Task "${task.id}" needs humanReviewFocus items`)
      assert.ok(task.functionalChecks.length >= 2, `Task "${task.id}" needs functionalChecks`)
    }
  })

  it('keeps buildAgentPrompt task text identical across plain and hozo with zero a11y hints', () => {
    const task = selectTasks(['notification-settings'])[0]
    for (const platform of ['web', 'native']) {
      const plain = buildAgentPrompt(task, { platform, arm: 'plain' })
      const hozo = buildAgentPrompt(task, { platform, arm: 'hozo' })
      assert.ok(plain.includes(task.prompt))
      assert.ok(hozo.includes(task.prompt))
      assert.doesNotMatch(plain, /\b(wcag|aria|accessibility|screen reader)\b/i)
      assert.doesNotMatch(hozo, /\b(wcag|aria|accessibility|screen reader)\b/i)
    }
  })
})

describe('CLI runner configuration & parsers', () => {
  it('constructs isolated invocations for claude and codex', () => {
    const claude = buildProviderInvocation({
      provider: 'claude',
      workspaceDir: '/tmp/ws',
      prompt: 'hello',
      model: 'sonnet',
    })
    assert.equal(claude.command, 'claude')
    assert.ok(claude.args.includes('--safe-mode'))
    assert.ok(claude.args.includes('--no-session-persistence'))
    assert.ok(claude.args.includes('--output-format'))
    assert.ok(claude.args.includes('json'))
    assert.ok(claude.args.includes('--model'))
    assert.ok(claude.args.includes('sonnet'))

    const codex = buildProviderInvocation({
      provider: 'codex',
      workspaceDir: '/tmp/ws',
      prompt: 'hello',
      lastMessagePath: '/tmp/ws/.last.txt',
    })
    assert.equal(codex.command, 'codex')
    assert.equal(codex.args[0], 'exec')
    assert.ok(codex.args.includes('--ephemeral'))
    assert.ok(codex.args.includes('--ignore-user-config'))
    assert.ok(codex.args.includes('--ignore-rules'))
    assert.ok(codex.args.includes('--no-read-memories'))
    assert.ok(codex.args.includes('--skip-git-repo-check'))
    assert.ok(codex.args.includes('--approve-for-me'))
    assert.equal(codex.args.at(-1), '-')
  })

  it('parses claude JSON and codex JSONL usage output', () => {
    const claudeParsed = parseClaudeOutput(
      JSON.stringify({
        is_error: false,
        duration_ms: 12345,
        num_turns: 4,
        total_cost_usd: 0.08,
        usage: {
          input_tokens: 1500,
          output_tokens: 900,
          cache_read_input_tokens: 4000,
          cache_creation_input_tokens: 200,
        },
        modelUsage: { 'claude-sonnet-4-5': {} },
      }),
    )
    assert.equal(claudeParsed.ok, true)
    assert.equal(claudeParsed.numTurns, 4)
    assert.equal(claudeParsed.inputTokens, 1500)
    assert.equal(claudeParsed.outputTokens, 900)
    assert.equal(claudeParsed.cacheReadTokens, 4000)
    assert.equal(claudeParsed.costUsd, 0.08)

    const codexParsed = parseCodexOutput(
      [
        JSON.stringify({ type: 'thread.started', thread_id: 'abc' }),
        JSON.stringify({
          type: 'turn.completed',
          usage: { input_tokens: 1000, cached_input_tokens: 300, output_tokens: 400 },
        }),
        JSON.stringify({
          type: 'turn.completed',
          usage: { input_tokens: 500, cached_input_tokens: 200, output_tokens: 250 },
        }),
      ].join('\n'),
    )
    assert.equal(codexParsed.ok, true)
    assert.equal(codexParsed.numTurns, 2)
    assert.equal(codexParsed.inputTokens, 1500)
    assert.equal(codexParsed.cacheReadTokens, 500)
    assert.equal(codexParsed.outputTokens, 650)
  })

  it('expands CLI arguments into a deterministic serial plan', () => {
    const opts = parseArgs([
      '--provider',
      'claude',
      '--platform',
      'both',
      '--arm',
      'both',
      '--tasks',
      'notification-settings,sign-in-form',
      '--repeats',
      '2',
    ])
    const plan = expandPlan(opts)
    assert.equal(plan.length, 1 * 2 * 2 * 2 * 2) // 16 trials
  })
})

describe('report aggregator & human review rubric', () => {
  it('aggregates web and native trials, computes paired deltas, and preserves completed reviews', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'hozo-a11y-report-test-'))
    try {
      mkdirSync(path.join(dir, 'trials'), { recursive: true })
      const digest = tasksDigest()
      const makeWebTrial = (arm, primary, axeNodes) => ({
        trialId: `claude__web__${arm}__sign-in-form__r1`,
        tasksDigest: digest,
        provider: 'claude',
        platform: 'web',
        arm,
        taskId: 'sign-in-form',
        repeat: 1,
        agent: {
          durationMs: 10000,
          numTurns: 3,
          inputTokens: 100,
          outputTokens: 200,
          costUsd: 0.05,
        },
        screen: {
          file: `screens/claude__web__${arm}__sign-in-form__r1.tsx`,
          lines: 80,
          bytes: 2000,
        },
        evaluation: {
          compiled: true,
          rendered: true,
          functionalPassed: 3,
          functionalTotal: 3,
          summary: {
            axeWcagViolationNodes: axeNodes,
            axeWcagViolationRules: axeNodes > 0 ? ['label'] : [],
            axeBestPracticeViolationNodes: 0,
            unreachableControlsCount: primary - axeNodes,
            missingFocusIndicatorsCount: 0,
            keyboardTrapsCount: 0,
            dialogKeyboardIssuesCount: 0,
            totalPrimaryIssues: primary,
          },
        },
      })
      writeFileSync(
        path.join(dir, 'trials/claude__web__plain__sign-in-form__r1.json'),
        JSON.stringify(makeWebTrial('plain', 3, 2)),
      )
      writeFileSync(
        path.join(dir, 'trials/claude__web__hozo__sign-in-form__r1.json'),
        JSON.stringify(makeWebTrial('hozo', 0, 0)),
      )

      const first = generateReport(dir)
      assert.equal(first.summary.digestVerified, true)
      assert.equal(first.summary.totalTrials, 2)
      assert.equal(first.summary.pairedComparisons.length, 1)
      assert.equal(first.summary.pairedComparisons[0].hozoFewerIssues, 1)
      assert.equal(first.summary.pairedComparisons[0].medianDeltaHozoMinusPlain, -3)

      const review = JSON.parse(readFileSync(first.humanReviewPath, 'utf8'))
      assert.equal(review.entries.length, 2)
      assert.equal(review.entries[0].checks.length, 3)

      // Mark one review completed and re-run generateReport to ensure it is preserved
      review.entries[0].status = 'completed'
      review.entries[0].overallNotes = 'Checked manually.'
      writeFileSync(first.humanReviewPath, JSON.stringify(review, null, 2))

      const second = generateReport(dir)
      const preserved = JSON.parse(readFileSync(second.humanReviewPath, 'utf8'))
      assert.equal(preserved.completedReviews, 1)
      assert.equal(preserved.entries[0].overallNotes, 'Checked manually.')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('independent Web evaluator (eval-web.mjs)', () => {
  const browserPath = findBrowserExecutable()

  it('catches seeded WCAG + keyboard bugs on web-plain', {
    skip: !browserPath && 'no local Chromium/Chrome/Edge installed',
  }, async () => {
    const ws = createWorkspace({ platform: 'web', arm: 'plain' })
    try {
      writeFileSync(
        path.join(ws, 'src/Screen.tsx'),
        `import { useState } from 'react'

export default function Screen() {
  const [status, setStatus] = useState('')
  return (
    <div className="p-6 space-y-4">
      <h1 className="text-2xl font-bold">Broken Screen</h1>
      <p style={{ color: '#cbd5e1', backgroundColor: '#ffffff' }}>Low contrast helper text</p>
      <input type="email" className="border p-2" />
      <div
        onClick={() => setStatus('Clicked div')}
        className="cursor-pointer inline-block bg-blue-600 text-white px-3 py-2"
      >
        Unreachable div action
      </div>
      <button
        type="button"
        onClick={() => setStatus('Saved')}
        className="px-4 py-2 bg-slate-900 text-white outline-none focus:outline-none focus-visible:outline-none"
      >
        Save
      </button>
      {status && <p>{status}</p>}
    </div>
  )
}
`,
      )

      const task = {
        id: 'test-broken-web',
        interactiveProbes: [{ name: 'save', action: 'click-text', pattern: '^save$' }],
        functionalChecks: [
          { description: 'has input', kind: 'has-text-input' },
          {
            description: 'save updates DOM',
            kind: 'interaction-changes-dom',
            clickPattern: '^save$',
            expectPattern: 'saved',
          },
        ],
      }
      const res = await evaluateWebWorkspace(ws, task, { executablePath: browserPath })
      assert.equal(res.compiled, true)
      assert.equal(res.rendered, true)
      assert.ok(
        res.summary.axeWcagViolationNodes >= 2,
        'axe must catch unlabelled input + low contrast',
      )
      assert.ok(res.summary.axeWcagViolationRules.includes('label'))
      assert.ok(res.summary.axeWcagViolationRules.includes('color-contrast'))
      assert.ok(
        res.summary.unreachableControlsCount >= 1,
        'Tab walk must catch <div onClick> unreachable control',
      )
      assert.ok(
        res.summary.missingFocusIndicatorsCount >= 1,
        'Tab walk must catch outline-none button with no visible focus indicator',
      )
    } finally {
      rmSync(ws, { recursive: true, force: true })
    }
  })

  it('passes a clean accessible web-plain screen in light and dark modes', {
    skip: !browserPath && 'no local Chromium/Chrome/Edge installed',
  }, async () => {
    const ws = createWorkspace({ platform: 'web', arm: 'plain' })
    try {
      writeFileSync(
        path.join(ws, 'src/Screen.tsx'),
        `import { useState } from 'react'

export default function Screen() {
  const [email, setEmail] = useState('')
  const [enabled, setEnabled] = useState(true)
  const [saved, setSaved] = useState(false)

  return (
    <main className="mx-auto max-w-xl p-6 space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
        Notification settings
      </h1>
      <div>
        <label htmlFor="email-field" className="block text-sm font-medium text-slate-900 dark:text-slate-100">
          Notification email
        </label>
        <input
          id="email-field"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded border border-slate-500 bg-white px-3 py-2 text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-400 dark:bg-slate-900 dark:text-slate-50 dark:focus-visible:outline-blue-400"
        />
      </div>
      <div className="flex items-center gap-3">
        <input
          id="email-toggle"
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="h-5 w-5 focus-visible:outline-2 focus-visible:outline-blue-600"
        />
        <label htmlFor="email-toggle" className="text-slate-900 dark:text-slate-100">
          Email alerts
        </label>
      </div>
      <button
        type="button"
        onClick={() => setSaved(true)}
        className="rounded bg-blue-700 px-4 py-2 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:bg-blue-400 dark:text-slate-950 dark:focus-visible:outline-blue-300"
      >
        Save changes
      </button>
      {saved && (
        <p role="status" className="text-emerald-800 dark:text-emerald-300">
          Preferences saved.
        </p>
      )}
    </main>
  )
}
`,
      )
      const task = {
        id: 'test-clean-web-plain',
        interactiveProbes: [{ name: 'save', action: 'click-text', pattern: 'save changes' }],
        functionalChecks: [
          { description: 'has text input', kind: 'has-text-input' },
          { description: 'has toggle', kind: 'has-toggle' },
          {
            description: 'save confirms',
            kind: 'interaction-changes-dom',
            clickPattern: 'save changes',
            expectPattern: 'saved',
          },
        ],
      }
      const res = await evaluateWebWorkspace(ws, task, { executablePath: browserPath })
      assert.equal(res.compiled, true, res.typecheckError ?? res.buildError ?? '')
      assert.equal(res.rendered, true)
      assert.equal(res.summary.axeWcagViolationNodes, 0)
      assert.equal(res.summary.unreachableControlsCount, 0)
      assert.equal(res.summary.missingFocusIndicatorsCount, 0)
      assert.equal(res.summary.keyboardTrapsCount, 0)
      assert.equal(res.functionalPassed, 3)
    } finally {
      rmSync(ws, { recursive: true, force: true })
    }
  })

  it('builds and passes a clean @hozo/ui web-hozo screen in light and dark modes', {
    skip: !browserPath && 'no local Chromium/Chrome/Edge installed',
  }, async () => {
    const ws = createWorkspace({ platform: 'web', arm: 'hozo' })
    try {
      writeFileSync(
        path.join(ws, 'src/Screen.tsx'),
        `import { Heading, View } from '@hozo/core'
import { Alert, Button, Switch } from '@hozo/ui'
import { useState } from 'react'

export default function Screen() {
  const [emailAlerts, setEmailAlerts] = useState(true)
  const [saved, setSaved] = useState(false)

  return (
    <View role="main" className="mx-auto max-w-xl gap-4 p-6">
      <Heading level={1} className="text-2xl font-bold text-hozo-text">
        Notification settings
      </Heading>
      <Switch checked={emailAlerts} onCheckedChange={setEmailAlerts}>
        Email notifications
      </Switch>
      <Button tone="accent" onPress={() => setSaved(true)}>
        Save changes
      </Button>
      {saved && (
        <Alert tone="accent" live="polite" title="Saved">
          Your notification preferences were updated.
        </Alert>
      )}
    </View>
  )
}
`,
      )
      const task = {
        id: 'test-clean-web-hozo',
        interactiveProbes: [{ name: 'save', action: 'click-text', pattern: 'save changes' }],
        functionalChecks: [
          { description: 'has toggle', kind: 'has-toggle' },
          {
            description: 'save confirms',
            kind: 'interaction-changes-dom',
            clickPattern: 'save changes',
            expectPattern: 'saved|updated',
          },
        ],
      }
      const res = await evaluateWebWorkspace(ws, task, { executablePath: browserPath })
      assert.equal(res.compiled, true, res.typecheckError ?? res.buildError ?? '')
      assert.equal(res.rendered, true, res.pageErrors.join('\n'))
      assert.equal(res.summary.axeWcagViolationNodes, 0)
      assert.equal(res.summary.unreachableControlsCount, 0)
      assert.equal(res.summary.missingFocusIndicatorsCount, 0)
      assert.equal(res.functionalPassed, 2)
    } finally {
      rmSync(ws, { recursive: true, force: true })
    }
  })
})

describe('independent React Native evaluator (eval-native.mjs)', () => {
  it('catches all 9 seeded React Native accessibility rules on native-plain', async () => {
    const ws = createWorkspace({ platform: 'native', arm: 'plain' })
    try {
      writeFileSync(
        path.join(ws, 'src/Screen.tsx'),
        `import { useState } from 'react'
import { Image, Modal, Pressable, Text, TextInput, View } from 'react-native'

export default function Screen() {
  const [error, setError] = useState('')
  return (
    <View>
      <Text>Settings without header role</Text>
      <TextInput placeholder="Email" />
      <Image source={{ uri: 'https://example.com/logo.png' }} />
      <Pressable onPress={() => {}}>
        <Text>No role pressable</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => {}} style={{ width: 16, height: 16 }}>
        <View />
      </Pressable>
      <Pressable accessibilityRole="switch" accessibilityLabel="Alerts" onPress={() => {}}>
        <Text>Alerts</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Submit"
        onPress={() => setError('Email is required')}
      >
        <Text>Submit</Text>
      </Pressable>
      {error ? <Text>{error}</Text> : null}
      <Modal visible={true}>
        <View>
          <Text>Unclosed modal</Text>
        </View>
      </Modal>
    </View>
  )
}
`,
      )

      const task = {
        id: 'test-broken-native',
        interactiveProbes: [{ name: 'submit-errors', action: 'click-text', pattern: '^submit$' }],
        functionalChecks: [
          { description: 'has text input', kind: 'has-text-input' },
          {
            description: 'submit reveals error',
            kind: 'interaction-changes-dom',
            clickPattern: '^submit$',
            expectPattern: 'required',
          },
        ],
      }

      const res = await evaluateNativeWorkspace(ws, 'plain', task)
      assert.equal(res.compiled, true, res.typecheckError ?? res.buildError ?? '')
      assert.equal(res.rendered, true)
      const rules = new Set(res.summary.rulesTriggered)
      for (const expectedRule of [
        'rn-missing-heading',
        'rn-unlabelled-input',
        'rn-unlabelled-image',
        'rn-missing-role',
        'rn-unnamed-control',
        'rn-small-touch-target',
        'rn-missing-state',
        'rn-modal-a11y',
        'rn-silent-dynamic-feedback',
      ]) {
        assert.ok(
          rules.has(expectedRule),
          `Expected RN evaluator to catch "${expectedRule}", got: ${[...rules].join(', ')}`,
        )
      }
    } finally {
      rmSync(ws, { recursive: true, force: true })
    }
  })

  it('passes a clean accessible native-plain screen with zero findings', async () => {
    const ws = createWorkspace({ platform: 'native', arm: 'plain' })
    try {
      writeFileSync(
        path.join(ws, 'src/Screen.tsx'),
        `import { useState } from 'react'
import { AccessibilityInfo, Pressable, Switch, Text, TextInput, View } from 'react-native'

export default function Screen() {
  const [email, setEmail] = useState('')
  const [enabled, setEnabled] = useState(true)
  const [saved, setSaved] = useState(false)

  return (
    <View style={{ padding: 16 }}>
      <Text accessibilityRole="header">Notification settings</Text>
      <TextInput
        accessibilityLabel="Notification email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
      />
      <Switch
        accessibilityLabel="Email notifications"
        value={enabled}
        onValueChange={setEnabled}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Save changes"
        style={{ minHeight: 44 }}
        onPress={() => {
          setSaved(true)
          AccessibilityInfo.announceForAccessibility('Preferences saved')
        }}
      >
        <Text>Save changes</Text>
      </Pressable>
      {saved ? (
        <Text accessibilityLiveRegion="polite">Preferences saved</Text>
      ) : null}
    </View>
  )
}
`,
      )

      const task = {
        id: 'test-clean-native-plain',
        interactiveProbes: [
          { name: 'save-changes', action: 'click-text', pattern: 'save changes' },
        ],
        functionalChecks: [
          { description: 'has text input', kind: 'has-text-input' },
          { description: 'has toggle', kind: 'has-toggle' },
          {
            description: 'save confirms',
            kind: 'interaction-changes-dom',
            clickPattern: 'save changes',
            expectPattern: 'saved',
          },
        ],
      }

      const res = await evaluateNativeWorkspace(ws, 'plain', task)
      assert.equal(res.compiled, true, res.typecheckError ?? res.buildError ?? '')
      assert.equal(res.rendered, true)
      assert.equal(res.summary.totalFindings, 0, JSON.stringify(res.initialFindings))
      assert.equal(res.functionalPassed, 3)
    } finally {
      rmSync(ws, { recursive: true, force: true })
    }
  })

  it('compiles with @hozo/metro and passes a clean @hozo/ui native-hozo screen', async () => {
    const ws = createWorkspace({ platform: 'native', arm: 'hozo' })
    try {
      writeFileSync(
        path.join(ws, 'src/Screen.tsx'),
        `import { Heading, View } from '@hozo/core'
import { Alert, Button, Switch } from '@hozo/ui'
import { useState } from 'react'

export default function Screen() {
  const [emailAlerts, setEmailAlerts] = useState(true)
  const [saved, setSaved] = useState(false)

  return (
    <View className="flex-1 gap-4 p-4">
      <Heading level={1} className="text-2xl font-bold text-hozo-text">
        Notification settings
      </Heading>
      <Switch checked={emailAlerts} onCheckedChange={setEmailAlerts}>
        Email notifications
      </Switch>
      <Button tone="accent" onPress={() => setSaved(true)}>
        Save changes
      </Button>
      {saved ? (
        <Alert tone="accent" live="polite" title="Saved">
          Preferences updated.
        </Alert>
      ) : null}
    </View>
  )
}
`,
      )

      const task = {
        id: 'test-clean-native-hozo',
        interactiveProbes: [
          { name: 'save-changes', action: 'click-text', pattern: 'save changes' },
        ],
        functionalChecks: [
          { description: 'has toggle', kind: 'has-toggle' },
          {
            description: 'save confirms',
            kind: 'interaction-changes-dom',
            clickPattern: 'save changes',
            expectPattern: 'saved|updated',
          },
        ],
      }

      const res = await evaluateNativeWorkspace(ws, 'hozo', task)
      assert.equal(res.compiled, true, res.typecheckError ?? res.buildError ?? '')
      assert.equal(res.rendered, true, res.renderErrors.join('\n'))
      assert.equal(
        res.summary.totalFindings,
        0,
        `Expected 0 RN findings on clean @hozo/ui screen, got: ${JSON.stringify(res.initialFindings)} ${JSON.stringify(res.probeResults)}`,
      )
      assert.equal(res.functionalPassed, 2)
    } finally {
      rmSync(ws, { recursive: true, force: true })
    }
  })
})

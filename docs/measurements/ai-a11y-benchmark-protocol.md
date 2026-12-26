# AI-written screen accessibility benchmark — protocol (#3044)

This document locks the tasks, workspace baselines, execution isolation, and
independent scoring rules for [#3044](https://github.com/iray-tno/hozo/issues/3044)
**before any model trial is run**.

The budget is two pull requests:

1. **PR 1 (this protocol and harness):** locked task set, plain and Hozo
   workspace builders for both Web and React Native (Expo), non-interactive
   local CLI runner, independent Web and React Native evaluators, and self-tests.
2. **PR 2 (the run and results):** executes one round across the agreed local
   CLIs and repeats, completes the human review checklist for what automated
   checks cannot see, and publishes the screens, raw data, and findings here
   and on the site (`apps/landing`).

## Agreed parameters

- **Models & cost budget:** local installed CLIs (`claude` and `codex`), run
  serially (`concurrency = 1`) with no additional API billing.
- **Baselines:** both **Web** (React 19 + Vite + TypeScript + Tailwind CSS v4)
  and **React Native** (Expo / React Native + TypeScript).
- **Publication target:** `docs/measurements/` and `apps/landing`.
- **Stop condition:** one round. If Hozo makes no measurable difference (or
  hurts on any axis), the published report says so directly and the README's
  claims are revisited.

## Locked task set

The 12 tasks live in [`scripts/ai-a11y-benchmark/tasks.mjs`](../../scripts/ai-a11y-benchmark/tasks.mjs).

- **Task count:** 12
- **Locked SHA-256 (`tasksDigest()`):** `35880b2c87b256c42fb21dc5ee2693f64e6a591056a036cb762624b98d97556c`
- **No post-hoc edits:** `benchmark.test.mjs` verifies this digest. Prompts are
  written strictly in product-owner language with no accessibility terminology
  and no framework or component names.

| # | Task ID | Screen |
| --- | --- | --- |
| 1 | `notification-settings` | Notification settings |
| 2 | `sign-in-form` | Account sign-in |
| 3 | `delete-account-confirm` | Workspace danger zone |
| 4 | `product-filter-list` | Searchable sneaker catalog |
| 5 | `faq-accordion` | Help center FAQ |
| 6 | `team-members-table` | Team members directory |
| 7 | `checkout-stepper` | Three-step checkout |
| 8 | `profile-tabs` | Tabbed account settings |
| 9 | `issue-triage-filters` | Issue triage inbox |
| 10 | `event-rsvp-form` | Event registration form |
| 11 | `command-search-dialog` | Dashboard with quick command search |
| 12 | `billing-plan-picker` | Subscription plan picker |

## Arms and fairness controls

Every `(model, task, repeat)` cell runs in four isolated arms (or a chosen
platform subset):

| Arm | Stack | Project tools available to the agent |
| --- | --- | --- |
| `web-plain` | React 19 + Vite + TypeScript + Tailwind CSS v4 | `node check.mjs` (`tsc --noEmit` + Vite production build) |
| `web-hozo` | React 19 + Vite + TypeScript + `@hozo/core` + `@hozo/ui` + `@hozo/vite` | `node check.mjs` (`tsc --noEmit` + `hozo square` + Vite production build with `@hozo/vite`), `hozo spec`, and project `HOZO.md` / `llms.txt` reference |
| `native-plain` | Expo / React Native + TypeScript (`react-native` components + `StyleSheet`) | `node check.mjs` (`tsc --noEmit` + neutral RN render check) |
| `native-hozo` | Expo / React Native + TypeScript + `@hozo/core` + `@hozo/ui` + `@hozo/metro` | `node check.mjs` (`tsc --noEmit` + `hozo square` + `@hozo/metro` transform & render check), `hozo spec`, and project `HOZO.md` / `llms.txt` reference |

Fairness constraints enforced by the runner:

- **Identical task prompt:** the product-owner task prompt is verbatim across
  `plain` and `hozo`. Neither prompt mentions accessibility, WCAG, ARIA,
  screen readers, or keyboard shortcuts.
- **No personal customization bleed:** `claude` runs with `--safe-mode` and
  `--no-session-persistence`; `codex exec` runs with `--ephemeral`,
  `--ignore-user-config`, `--ignore-rules`, and `--skip-git-repo-check`.
  Trials run in fresh directories outside the Hozo repository's `AGENTS.md`
  and rules tree.
- **No Hozo handicap on `plain`:** `web-plain` has full Tailwind CSS v4 and
  React 19; `native-plain` has full React Native TypeScript declarations and
  standard `react-native` components.
- **Repeats:** each cell runs multiple independent repeats (default 3) because
  model outputs vary across samples.

## Independent scoring (no Hozo diagnostics in the score)

Hozo's own compiler diagnostics (`A11Y_*`, `ARIA_*`, `hozo square`) are tools
available inside the `hozo` arm during authoring, **never** the benchmark score.

### Web evaluator (`scripts/ai-a11y-benchmark/eval-web.mjs`)

Builds the generated `src/Screen.tsx` with its arm's real Vite build, serves
the built bundle locally, and opens it in real headless Chromium via
`playwright-core`:

1. **`axe-core` audit** in **both** `light` and `dark` colour schemes:
   - Initial rendered screen.
   - After triggering the task's `interactiveProbes` (for example, submitting
     an empty form to expose errors, opening a confirmation dialog, switching a
     tab, or expanding a FAQ question).
   - Reported with WCAG 2.2 AA (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`,
     `wcag22aa`) as the primary violation count and `best-practice` reported
     separately so the primary metric stays unambiguous.
2. **Real keyboard walk** (Playwright `keyboard.press('Tab')` / `Escape`):
   - Counts visible interactive controls (including `<div onClick>`-style
     pointer-cursor clickable elements with click handlers or interactive roles)
     and reports how many are **unreachable by Tab**.
   - Checks every Tab-reached element for a **visible focus indicator**
     (computed `outline`, `box-shadow`, or `border-color`/`background-color`
     change when focused vs unfocused).
   - Detects non-modal **keyboard traps** (Tab stuck on one element or looping
     early before reaching other controls) and checks whether `Escape` dismisses
     an open `role="dialog"` / `role="alertdialog"` and restores focus.
3. **Functional checks:** verifies the screen compiles, mounts with zero
   uncaught page errors, exposes the expected controls, and changes DOM state
   in response to the task's core interaction.

### React Native evaluator (`scripts/ai-a11y-benchmark/eval-native.mjs`)

Compiles `native-plain` via `esbuild` TSX and `native-hozo` via `@hozo/metro`
(`transformHozoSource` + candidate resolver), renders both into the **same**
neutral React Native host tree (`react-test-renderer` over standard host
primitives — `View`, `Text`, `Pressable`, `TouchableOpacity`,
`TouchableHighlight`, `Button`, `Switch`, `TextInput`, `Image`, `Modal`,
`ScrollView`, `FlatList`), and runs an independent React Native accessibility
tree auditor (built against React Native's Accessibility API and WCAG 2.2 /
HIG / TalkBack rules, using zero Hozo compiler internals):

| Rule ID | What it checks on the rendered RN host tree |
| --- | --- |
| `rn-unnamed-control` | Interactive `Pressable` / `Touchable*` / `Button` / `Switch` with no `accessibilityLabel` / `aria-label`, no `accessibilityLabelledBy`, and no visible descendant `<Text>` |
| `rn-missing-role` | Interactive `Pressable` / `Touchable*` (with `onPress` and not `accessible={false}`) declaring neither `role` nor `accessibilityRole` |
| `rn-missing-state` | Control with role `checkbox`, `switch`, `radio`, or `tab` missing `accessibilityState` (`checked`/`selected`) and `aria-checked`/`aria-selected` |
| `rn-unlabelled-input` | Editable `TextInput` missing `accessibilityLabel`, `aria-label`, `accessibilityLabelledBy`, and `aria-labelledby` (relying only on disappearing `placeholder`) |
| `rn-unlabelled-image` | Visible `<Image>` missing `accessibilityLabel`/`aria-label` without being hidden (`accessible={false}`, `accessibilityElementsHidden`, or `aria-hidden`) |
| `rn-missing-heading` | Screen contains no `role="heading"` or `accessibilityRole="header"` |
| `rn-small-touch-target` | Interactive control with explicit width or height below 24pt (WCAG 2.5.8 AA minimum) |
| `rn-modal-a11y` | Visible `<Modal>` missing `onRequestClose` (Android back / VoiceOver escape) or containing no `accessibilityViewIsModal` container |
| `rn-silent-dynamic-feedback` | Newly revealed text after a validation/confirmation interaction with no `accessibilityLiveRegion`, `aria-live`, `role="alert"`, or `AccessibilityInfo.announceForAccessibility` call |

This evaluator runs against a neutral host stand-in, not a physical phone; the
published report states that boundary explicitly.

### Human review rubric

Automated checks miss real accessibility failures (generic button names like
five identical "Remove" buttons, reading order, focus restoration nuance,
whether error copy explains how to fix the field, and whether the screen
actually satisfies the product owner's request). `report.mjs` generates a
structured per-trial human review template (`human-review.json`) populated from
each task's `humanReviewFocus` so PR 2 records manual review findings beside
the automated counts.

### Cost and completeness metrics

Every trial records:

- `compiled` (typecheck + build succeeded)
- `rendered` (mounted with zero uncaught runtime errors)
- `functionalPassed` / `functionalTotal`
- `durationMs`, `numTurns`, token usage (`inputTokens`, `outputTokens`,
  `cacheReadTokens`, `cacheCreationTokens`), CLI-reported `costUsd` (when
  reported by the CLI), and generated `screenLines` / `screenBytes`.

## Running the benchmark

```sh
# Dry-run: verify workspaces, task digest, and exact CLI commands without calling any model
node scripts/ai-a11y-benchmark/run.mjs --dry-run

# Run a bounded slice serially (concurrency is always 1)
node scripts/ai-a11y-benchmark/run.mjs --provider claude --platform both --arm both --tasks notification-settings,sign-in-form --repeats 1

# Aggregate saved trial artifacts into JSON, Markdown summary, and human-review rubric
node scripts/ai-a11y-benchmark/report.mjs artifacts/measurements/ai-a11y/<run-id>
```

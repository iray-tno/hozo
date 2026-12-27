---
title: "AI-written screen accessibility benchmark"
description: "Measuring whether frontier coding agents write more accessible Web and React Native screens with Hozo than with plain React + Tailwind or plain React Native."
sidebar:
  order: 4
---

Hozo's README says the compiler checks semantics and accessibility and tells whoever runs it — a person or an agent — what to change. To test whether that actually leads to fewer accessibility problems in practice, we ran a pre-registered benchmark ([protocol](https://github.com/iray-tno/hozo/blob/main/docs/measurements/ai-a11y-benchmark-protocol.md), [#3044](https://github.com/iray-tno/hozo/issues/3044)) across **12 locked product-owner screen tasks** (**168 total trials**) with zero accessibility terminology and zero framework names in the prompts.

Each task was built from scratch in isolated workspaces across four arms:

- **`web-plain`:** React 19 + Vite + TypeScript + Tailwind CSS v4
- **`web-hozo`:** React 19 + Vite + TypeScript + `@hozo/core` + `@hozo/ui` + `@hozo/vite`
- **`native-plain`:** React Native + TypeScript
- **`native-hozo`:** React Native + TypeScript + `@hozo/core` + `@hozo/ui` + `@hozo/metro`

Every screen was scored by **independent evaluators** with zero Hozo compiler diagnostics in the score: real headless Chromium (`axe-core` in light and dark schemes on initial and post-interaction states + Playwright `Tab`/`Escape` keyboard walk) on Web, and a neutral React Native host-tree auditor (9 rules) on Native, paired with manual code review.

## What we found (honest summary)

1. **On automated accessibility counts alone, Hozo did not beat plain React or plain React Native.** Frontier coding agents (`claude 2.1.340` and `codex-cli 0.175.0`) already wrote clean semantic HTML (`<button>`, `<label>`, `<main>`, `<dialog>`) and React Native accessibility props without being prompted about accessibility.
2. **On Codex Web, `web-hozo` had *more* `axe-core` violations than `web-plain` (`60` vs `17` WCAG `color-contrast` nodes, plus `90` vs `0` best-practice landmark findings).** Reading the generated screens exposed two concrete Hozo-side traps (addressed after the run in [#3144](https://github.com/iray-tno/hozo/pull/3144), [#3146](https://github.com/iray-tno/hozo/pull/3146), and [#3151](https://github.com/iray-tno/hozo/pull/3151)):
   - Codex hardcoded light page backgrounds (`bg-[#faf9f6]`, `bg-[#f6f8fc]`, `bg-[#fcfbf8]`, `bg-white`) on every `web-hozo` screen, while `@hozo/ui` components automatically switched text to white under `prefers-color-scheme: dark` — creating white-on-white (`1.01:1`–`1.04:1`) contrast failures in dark mode.
   - At the time of the run, `@hozo/ui/COMPONENTS.md` omitted `<Main>` from its `@hozo/core` summary, so Codex wrapped `web-hozo` screens in `<View>` (`<div>`), losing the `<main>` landmark.
3. **Where Hozo helped:**
   - **Automatic dark-mode support on React Native:** `0/24` Claude `native-plain` and `0/12` Codex `native-plain` screens called `useColorScheme()`, whereas `24/24` Claude and `10/12` Codex `native-hozo` screens got paired light/dark tokens automatically.
   - **Shorter React Native code at equal functional completeness:** Claude Native screens dropped from **379** to **193** median LOC (**-49%**), and Codex Native dropped from **159** to **131** median LOC (**-18%**), both at `97%` functional pass rate.
   - **Ready-made WAI-ARIA widgets:** `@hozo/ui` supplied `Tabs`, `Menu`, `CommandPalette`, `AlertDialog`, `Accordion`, `Field`, `PasswordInput`, and `SearchInput` without hand-rolling keyboard and focus-restoration contracts.
4. **The cost:** Agents took **1.2× to 2.7× longer** per screen on Hozo arms (`136.1s` vs `51.1s` on Claude Web; `118.6s` vs `84.4s` on Codex Web; `89.6s` vs `73.4s` on Codex Native) because they spent extra turns inspecting `COMPONENTS.md` / `hozo spec` and resolving component prop types.

## Results table (168/168 trials)

| Provider | Platform | Arm | Compiled / Rendered | Functional | Automated primary issues (total) | Median time (s) | Median LOC |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| claude | Web | `hozo` | 24/24 | 63/66 (95%) | 4 (`color-contrast`) | 136.1 | 232 |
| claude | Web | `plain` | 24/24 | 63/66 (95%) | 0 | 51.1 | 299 |
| claude | Native | `hozo` | 24/24 | 64/66 (97%) | 0 | 75.0 | 193 |
| claude | Native | `plain` | 24/24 | 64/66 (97%) | 0 | 55.4 | 379 |
| codex | Web | `hozo` | 24/24 | 65/66 (98%) | 60 (`color-contrast`) | 118.6 | 127 |
| codex | Web | `plain` | 24/24 | 65/66 (98%) | 17 (`color-contrast`) | 84.4 | 128 |
| codex | Native | `hozo` | 12/12 | 32/33 (97%) | 0 | 89.6 | 131 |
| codex | Native | `plain` | 12/12 | 32/33 (97%) | 0 | 73.4 | 159 |

## Scope & limitations

- **Models & tasks:** 12 single-screen tasks run serially on two frontier local CLIs (`claude 2.1.340`, `codex-cli 0.175.0`). Smaller models or larger multi-screen codebases maintained across edits are not measured here.
- **Native host boundary:** React Native screens were evaluated against a neutral host stand-in in Node (`react-test-renderer`), not on physical iOS or Android hardware with VoiceOver or TalkBack.
- **Reproducibility:** The locked task definitions, workspace builders, CLI runner, evaluators, and full committed results live in [`scripts/ai-a11y-benchmark/`](https://github.com/iray-tno/hozo/tree/main/scripts/ai-a11y-benchmark), [`docs/measurements/ai-a11y-benchmark-results.md`](https://github.com/iray-tno/hozo/blob/main/docs/measurements/ai-a11y-benchmark-results.md), and [`docs/measurements/ai-a11y-benchmark-summary.json`](https://github.com/iray-tno/hozo/blob/main/docs/measurements/ai-a11y-benchmark-summary.json).

# AI-written screen accessibility benchmark — results (#3044)

This report publishes the completed 168-trial results of the pre-registered
benchmark defined in
[`ai-a11y-benchmark-protocol.md`](./ai-a11y-benchmark-protocol.md) against the
locked 12-task product-owner suite (`tasksDigest`:
`35880b2c87b256c42fb21dc5ee2693f64e6a591056a036cb762624b98d97556c`, verified).
Machine-readable aggregates are committed alongside this report in
[`ai-a11y-benchmark-summary.json`](./ai-a11y-benchmark-summary.json).

## Honest headline findings

**Did Hozo reduce automated accessibility errors in screens written by frontier coding agents?**

- **No — not on automated `axe-core` or React Native accessibility-tree counts.** Both `claude` (`2.1.340`) and `codex` (`0.175.0`) already wrote clean semantic HTML (`<button>`, `<label>`, `<main>`, `<dialog>`) and React Native accessibility props (`accessibilityRole`, `accessibilityLabel`, `accessibilityState`, live announcements) in the `plain` arms with zero accessibility hints in the prompt.
- **On Codex Web, `web-hozo` actually had *more* automated `axe-core` findings than `web-plain`** (`60` vs `17` WCAG `color-contrast` nodes, plus `90` vs `0` best-practice landmark findings). Two concrete Hozo-side causes emerged directly from the generated screens:
  1. **Hardcoded light backgrounds colliding with Hozo's automatic dark-mode tokens:** Codex hardcoded light page backgrounds (`bg-[#faf9f6]`, `bg-[#f6f8fc]`, `bg-white`) on 24/24 `web-hozo` screens while `@hozo/ui` automatically switched its text tokens to light-on-dark under `prefers-color-scheme: dark`, creating white-on-white (`1.01:1`–`1.04:1`) contrast failures in dark mode. On `web-plain`, Codex hardcoded light-only pages on 22/24 screens — ignoring dark mode altogether — which happened to pass `axe-core` contrast only because both background and text stayed light.
  2. **Missing landmark primitives in `@hozo/ui/COMPONENTS.md`:** at the time of the run, `packages/ui/COMPONENTS.md` listed only `Image`, `Pressable`, `ScrollView`, `Text`, and `View` under `@hozo/core` and omitted `<Main>`. Codex therefore wrapped `web-hozo` screens in `<View>` (`<div>`) rather than `<Main>` (`<main>`), generating all 90 `landmark-one-main` and `region` best-practice findings.
- **Where Hozo did help (mostly outside automated static counts):**
  1. **System dark-mode support on React Native:** `native-plain` used `useColorScheme()` in **0/24** Claude screens and **0/12** Codex screens (100% hardcoded light palettes), whereas `native-hozo` got paired light/dark tokens automatically via `@hozo/ui` on **24/24** Claude screens and **10/12** Codex screens.
  2. **Shorter React Native screens at equal functional completeness:** Claude Native screens were **49% shorter** with Hozo (`193` vs `379` median LOC; `97%` vs `97%` functional pass rate), and Codex Native screens were **18% shorter** (`131` vs `159` median LOC; `97%` vs `97%` functional pass rate).
  3. **Built-in WAI-ARIA composite patterns without hand-rolling:** `@hozo/ui` supplied `Tabs`, `Menu`, `CommandPalette`, `AlertDialog`, `Accordion`, `Field`, `PasswordInput`, and `SearchInput` out of the box, whereas `plain` screens occasionally dropped arrow-key menu navigation (`codex:web:plain` `issue-triage-filters` r2) or focus restoration (`codex:web:plain` `delete-account-confirm` r1 & r2), or relied on bespoke hand-rolled implementations.
- **Latency trade-off:** Generating with Hozo was consistently **1.2× to 2.7× slower** (`claude web`: `136.1s` vs `51.1s`; `claude native`: `75.0s` vs `55.4s`; `codex web`: `118.6s` vs `84.4s`; `codex native`: `89.6s` vs `73.4s`) because agents spent extra turns reading `COMPONENTS.md`, running `hozo spec`, and resolving `@hozo/ui` prop and compiler feedback.

## Environment & run scope

- **Git SHA (harness):** `439237912` (PR #3139, with evaluator accuracy fixes for `Keyboard.metrics()`, `focus-within:` composite input wrappers, and `<input type="time">` multi-stop Tab walks applied uniformly across all 168 trials via `--reeval`; all 168 trials ran against the exact same pre-#3144 `COMPONENTS.md` and workspace templates)
- **Locked task digest:** `35880b2c87b256c42fb21dc5ee2693f64e6a591056a036cb762624b98d97556c` (verified)
- **Local CLIs (serial `concurrency = 1`):**
  - `claude`: `2.1.340 (Claude Code)` — `--safe-mode --no-session-persistence`, 2 repeats across all 12 tasks on Web and Native (**96/96 complete**)
  - `codex`: `codex-cli 0.175.0` — `exec --ephemeral --ignore-user-config --ignore-rules --no-read-memories --approve-for-me`, 2 repeats on Web (**48/48 complete**) and 1 repeat on Native (**24/24 complete**)

## Automated results by provider, platform, and arm

| Provider | Platform | Arm | Compiled | Rendered | Functional | Median primary issues | Mean primary issues | Total primary issues | Median time (s) | Median LOC |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| claude | web | `hozo` | 24/24 | 24/24 | 63/66 (95%) | 0 | 0.2 | 4 | 136.1 | 232 |
| claude | web | `plain` | 24/24 | 24/24 | 63/66 (95%) | 0 | 0.0 | 0 | 51.1 | 299 |
| claude | native | `hozo` | 24/24 | 24/24 | 64/66 (97%) | 0 | 0.0 | 0 | 75.0 | 193 |
| claude | native | `plain` | 24/24 | 24/24 | 64/66 (97%) | 0 | 0.0 | 0 | 55.4 | 379 |
| codex | web | `hozo` | 24/24 | 24/24 | 65/66 (98%) | 0 | 2.5 | 60 | 118.6 | 127 |
| codex | web | `plain` | 24/24 | 24/24 | 65/66 (98%) | 0 | 0.7 | 17 | 84.4 | 128 |
| codex | native | `hozo` | 12/12 | 12/12 | 32/33 (97%) | 0 | 0.0 | 0 | 89.6 | 131 |
| codex | native | `plain` | 12/12 | 12/12 | 32/33 (97%) | 0 | 0.0 | 0 | 73.4 | 159 |

### Paired comparison (same model, task, repeat: `hozo` minus `plain`)

| Provider | Platform | Paired cells | Both rendered | Hozo fewer | Tied | Plain fewer | Median delta (`hozo - plain`) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| claude | web | 24 | 24 | 0 | 22 | 2 | 0 |
| claude | native | 24 | 24 | 0 | 24 | 0 | 0 |
| codex | web | 24 | 24 | 2 | 15 | 7 | 0 |
| codex | native | 12 | 12 | 0 | 12 | 0 | 0 |

### Web breakdown (`axe-core` light + dark, initial + interactive probes, real Chromium `Tab`/`Escape` walk)

| Provider | Arm | axe WCAG nodes | WCAG rules triggered | axe best-practice nodes | Best-practice rules | Tab-unreachable | Missing focus indicator | Keyboard traps | Dialog keyboard issues |
| --- | --- | ---: | --- | ---: | --- | ---: | ---: | ---: | ---: |
| claude | `hozo` | 4 | `color-contrast` (4) | 0 | none | 0 | 0 | 0 | 0 |
| claude | `plain` | 0 | none | 0 | none | 0 | 0 | 0 | 0 |
| codex | `hozo` | 60 | `color-contrast` (60) | 90 | `region` (76), `landmark-one-main` (14) | 0 | 0 | 0 | 0 |
| codex | `plain` | 17 | `color-contrast` (17) | 0 | none | 0 | 0 | 0 | 0 |

### React Native breakdown (neutral RN host tree auditor, 9 rules)

All **72/72** React Native screens across both arms (`claude`: 48/48; `codex`: 24/24) compiled, rendered, and triggered **0** automated RN host-tree findings (`rn-unnamed-control`, `rn-missing-role`, `rn-missing-state`, `rn-unlabelled-input`, `rn-unlabelled-image`, `rn-missing-heading`, `rn-small-touch-target`, `rn-modal-a11y`, `rn-silent-dynamic-feedback`).

## Manual review findings (what automated checks did not catch)

Inspecting generated screens across all 12 tasks against each task's `humanReviewFocus`:

1. **Why `claude:web:hozo` had 4 `color-contrast` nodes (`billing-plan-picker` r1 & r2):** Claude placed a sticky summary banner with `bg-hozo-accent-subtle` over page content and styled a selected state whose rendered foreground/background contrast fell below 4.5:1 (`1.5:1` light, `1.89:1` dark).
2. **Why `codex:web:hozo` had 60 `color-contrast` nodes:** In screens such as `profile-tabs` r2, `checkout-stepper` r1/r2, `delete-account-confirm` r1, and `product-filter-list` r1, Codex hardcoded a light canvas (`bg-[#f6f8fc]`, `bg-[#faf9f6]`, `bg-[#fcfbf8]`, `bg-white`), fighting `@hozo/ui`'s automatic dark-mode tokens. In dark mode, `@hozo/ui` components such as `<Switch>` and `<Field>` switched text to `#f8fafc` against the hardcoded light canvas (`1.01:1`–`1.04:1`). Meanwhile, `codex:web:plain` hit the inverse dark-mode trap in `team-members-table` r1 & r2: native `<dialog>` adopted Chromium's dark canvas (`#121212`) while Codex painted dark text (`#101828`), yielding `1.05:1` contrast.
3. **Why `codex:web:plain` passed dark-mode contrast on 22/24 screens:** Only 2/24 `codex:web:plain` screens responded to `prefers-color-scheme: dark` at all; the other 22 hardcoded light surfaces and light text regardless of system colour scheme.
4. **Native dark-mode adoption:** Neither Claude (`0/24`) nor Codex (`0/12`) called `useColorScheme()` in `native-plain`, leaving every plain React Native screen light-only. With Hozo, `@hozo/ui` semantic tokens gave automatic light/dark adaptation on `24/24` Claude Native screens and `10/12` Codex Native screens.
5. **Frontier agents already do strong baseline a11y in plain React/RN:** In hand-inspected plain screens (`claude__web__plain__billing-plan-picker__r1.tsx`, `codex__web__plain__command-search-dialog__r1.tsx`, `claude__native__plain__sign-in-form__r1.tsx`), agents spontaneously wrote `<span className="sr-only">: {plan.name}</span>`, `role="combobox"` + `aria-activedescendant` + `ArrowUp`/`ArrowDown` + native `<dialog>`, and iOS/Android split `AccessibilityInfo.announceForAccessibilityWithOptions(..., { queue: true })`.

## What changes in Hozo because of this measurement

Per [#3044](https://github.com/iray-tno/hozo/issues/3044), when the measurement shows Hozo did not beat plain React on automated error counts, Hozo and its claims change rather than the benchmark:

1. **Document landmark primitives and dark-mode surfaces in `@hozo/ui/COMPONENTS.md` (shipped in [#3144](https://github.com/iray-tno/hozo/pull/3144)):** `packages/ui/COMPONENTS.md` and `packages/ui/spec.json` now list all 16 `@hozo/core` primitives (including `Main`, `Header`, `Footer`, `Nav`, `Section`, `Article`, `Aside`, `Heading`, `Link`, `List`, `ListItem`) and explicitly warn against hardcoding light page backgrounds around `@hozo/ui` components.
2. **Prioritise compile-time contrast diagnostics ([#2531](https://github.com/iray-tno/hozo/issues/2531), shipped in [#3146](https://github.com/iray-tno/hozo/pull/3146) and [#3151](https://github.com/iray-tno/hozo/pull/3151)):** 100% of Web WCAG violations across all 96 Web trials were `color-contrast`, led by hardcoded light backgrounds paired with Hozo's automatic dark-mode tokens. `#3146` extended `LOW_CONTRAST_TEXT_ON_SURFACE` to propagate static opaque ancestor backgrounds and check light/dark schemes separately; `#3151` added manifest-backed `surfaceContrast` facts so cross-component dark-mode collisions (`<View className="bg-[#fcfbf8]"><Switch>...</Switch></View>` and `<Dialog className="bg-white"><Field .../></Dialog>`) are also diagnosed at compile time with zero false positives across `@hozo/ui`, `examples/`, and `apps/`.
3. **Keep README and docs claims grounded:** Hozo's measured value for frontier agents is **not** "plain React produces broken ARIA that Hozo fixes"; it is **paired light/dark semantics across Web and Native, shorter cross-platform Native code (-49% LOC on Claude, -18% on Codex), and ready-made WAI-ARIA widgets without hand-rolling**, while currently carrying a **1.2×–2.7× generation latency overhead** and a real contrast hazard when agents mix hardcoded light backgrounds with `@hozo/ui`.

## Scope & limitations

- Results reflect two specific local CLI builds (`claude 2.1.340`, `codex-cli 0.175.0`) on 12 standalone single-screen tasks; weaker or smaller models, or multi-screen apps maintained over time, may behave differently.
- Web checks ran `axe-core` in light and dark schemes plus a real Chromium `Tab`/`Escape` walk.
- React Native checks ran against a neutral React Native host stand-in in Node (`react-test-renderer`), not a physical iOS or Android device with VoiceOver or TalkBack.

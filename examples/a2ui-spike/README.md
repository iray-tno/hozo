# A2UI Phase 1 Spike (`@hozo/example-a2ui-spike`)

Verification harness for [#2251](https://github.com/iray-tno/hozo/issues/2251): feeds the same [A2UI](https://github.com/a2ui-project/a2ui) v1.0 (and v0.9.1) messages through **`@hozo/a2ui`** (`packages/a2ui`) on **both Web and React Native** from one `@hozo/ui` semantic catalog, and records what the renderer contract needs from Hozo components.

The DOM-free runtime, strict Zod 4 schemas, and `@hozo/ui` catalog originally prototyped here now live in [`packages/a2ui`](../../packages/a2ui/README.md) (`@hozo/a2ui`, `@hozo/a2ui/schemas`, `@hozo/a2ui/catalog`); this example consumes that package directly as its Web + Native parity and agent-eval harness.

## Why a custom DOM-free renderer instead of published A2UI adapters

Before writing code, we unpacked and inspected the published npm packages referenced in `#2251` (`@a2ui/react@0.15.0` and `0.16.1`, `@a2ui/web_core@0.15.0` and `0.16.1`, and `a2ui-react-native-renderer@1.0.0`). Every published renderer currently fails at least one hard repository constraint:

| Property | `@a2ui/react` (`0.15.0` / `0.16.1`) | `@a2ui/web_core` (`0.15.0` / `0.16.1`) | `a2ui-react-native-renderer` (`1.0.0`) | This spike (`examples/a2ui-spike`) |
| --- | --- | --- | --- | --- |
| A2UI wire versions | `v0.9` / `1.0` | `v0.9` / `1.0` | `v0.9` / `v0.9.1` only (no `@path`, no inline `createSurface`) | `1.0` and `v0.9.1` |
| Zod dependency | `zod@^3.25.76` (21 files in `web_core` use `._def` / `zod-to-json-schema@3`) | `zod@^3.25.76` | `zod@^3.25.76` (6 files use `._def` / 1-arg `z.record`) | Workspace `zod@4.6.6` (`z.toJSONSchema` built-in) |
| `pnpm audit --audit-level=high` | Fails on unpatched Zod 3 `GHSA-mrhx-c7xc-m3w5` | Fails on `GHSA-mrhx-c7xc-m3w5` | Fails on `GHSA-mrhx-c7xc-m3w5` | **Passes** (0 high, 0 critical, zero `ignoreGhsas` exceptions) |
| Web DOM coupling | Wraps every component in `<a2ui-react-*>` Custom Elements (`HTMLElement`), uses `react-dom.createPortal`, DOM `Element` `accessibilityRef` (`0.16.1`) | `@a2ui/web_core/v1_0` re-exports `universal/index.js` pulling `lit` (22 files) + `@lit/context` | React Native only; separate catalog/presenter API (`defineA2UICatalog`, `A2UIDynamic*Schema`) | **Zero DOM globals** (`HTMLElement`/`document` absent on Native); zero custom elements; zero `lit` |
| Single catalog across Web + Native | No (Web-only) | Core only | No (separate schema/presenter contract) | **Yes** — one renderer + one `hozo-catalog.tsx` |

Keeping the renderer inside Hozo's own stack costs **1,057 lines** of TypeScript (`src/protocol.ts` 349 lines, `src/engine.ts` 611 lines, `src/renderer.ts` 97 lines) plus **239 lines** for the 5-component semantic catalog (`src/hozo-catalog-schemas.ts` 105 lines, `src/hozo-catalog.tsx` 134 lines), with zero new external runtime dependencies beyond workspace `zod@4.6.6`.

## Architecture

- **`src/protocol.ts`** — Zod 4 wire schemas for A2UI v1.0 (`@path`, `@call`, inline `createSurface.components` + `createSurface.dataModel`) and v0.9.1 (`path`, `call`, progressive `createSurface` → `updateComponents` → `updateDataModel`), plus `action` and `error` renderer-to-agent envelopes.
- **`src/engine.ts`** — DOM-free reactive `createA2uiStore` with scoped JSON Pointer resolution, template child-list expansion (`{ componentId, path }`), strict catalog validation, action context resolution, `deleteSurface`, and `exportCatalogJsonSchema` (JSON Schema 2020-12 via Zod 4's native `z.toJSONSchema`).
- **`src/renderer.ts`** — DOM-free `<A2uiSurface />` using React's `useSyncExternalStore` and `createElement(Fragment, ...)`. Enforces cycle detection and `allowedChildren` without emitting wrapper elements.
- **`src/hozo-catalog-schemas.ts`** — JSX-free strict Zod 4 schemas for `Stack`, `Card`, `Text`, `Alert`, and `Button`. `className` and `style` are omitted and rejected by `.strict()`.
- **`src/hozo-catalog.tsx`** — Single React component catalog compiled by `@hozo/vite` on Web and `transformHozoSource` on Native.

## What the A2UI renderer contract needs from Hozo components

1. **Bounded semantic props compile statically when ternaries stay inline inside `cx(...)`.**
   Assigning variant/tone class strings to local variables (`const toneClass = ...; cx(variantClass, toneClass)`) triggered `DYNAMIC_CLASS_NAME_NOT_RESOLVED` in `@hozo/vite`. Inlining ternaries directly inside `cx(...)` (the same pattern `packages/ui/src/stack.tsx` uses) compiled `A2uiText` with **zero** build-time fallback diagnostics on both Web and Native.
2. **`@hozo/ui` has no styled `Text` component yet.**
   `Button`, `Card`, `Stack`, and `Alert` all mapped cleanly from `@hozo/ui`, while `Text` required a thin `A2uiText` wrapper around `@hozo/core`'s `Text` with bounded `variant` (`heading | subheading | body | caption`) and `tone` (`body | subtle | accent | danger`) enums. A future `@hozo/a2ui` package (or `@hozo/ui` itself) needs a canonical semantic text surface so catalog authors do not duplicate typography tokens.
3. **Accessibility maps onto Hozo props without DOM refs.**
   A2UI `accessibility` (`label`, `live`, `hidden`) translates directly to `Button.accessibilityLabel`, `Alert.live`, and a `View` with `aria-hidden` — no DOM `Element` ref (`accessibilityRef`) or Custom Element host is needed.
4. **Strict schema boundaries enforce the design system at parse time.**
   Because every component schema uses `.strict()` without `className`/`style`, agent payloads containing arbitrary Tailwind classes (`bg-[#ff0044]`), out-of-vocabulary tones (`neon`), or the reserved `Surface` name fail validation and emit structured A2UI `VALIDATION_FAILED` errors rather than leaking into rendered props. The same schemas emit JSON Schema 2020-12 (`additionalProperties: false`) for agent prompts.
5. **Real Native Hozo bug surfaced by live A2UI updates ([#2273](https://github.com/iray-tno/hozo/issues/2273), fixed in [#2284](https://github.com/iray-tno/hozo/pull/2284)).**
   Running live `updateDataModel` updates across both platforms exposed a bug in `packages/primitives/src/pressable.native.tsx` where `TransitionPressable` cached initial `colorRanges` in a `useRef` and only updated them on pointer/focus callbacks — causing an in-place `disabled={true} -> false` flip on `<Button tone="accent" />` to turn the label `#ffffff` while leaving `backgroundColor` stuck at `#f1f5f9`. Fixed in [#2284](https://github.com/iray-tno/hozo/pull/2284); `scripts/check-native-parity.test.mjs` now asserts full in-place unlocked Web vs Native parity directly on the mounted Native tree.

## Markdown in `Text`

A2UI's `Text` carries simple Markdown. Here it is drawn by `@hozo/ui`'s `Markdown` ([#2566](https://github.com/iray-tno/hozo/issues/2566)), so `**bold**`, `inline code`, lists and fenced code appear as formatting rather than as the characters typed. Links, images and HTML are not drawn, which is what the A2UI basic catalog asks for. The text is parsed at runtime; the variant and tone are the class on it, compiled with the catalog.

`scripts/check-native-parity.test.mjs` sends a Markdown summary to both platforms and compares the paragraph's colour and size, the weight of the bold, the background of the inline code and the list items. It first failed: a class on `Markdown`'s box reached the text on the Web and not on Native, because React Native passes no text style down from a `View`. The Native compiler now publishes a caller's class to the text it cannot see, as it already did the component's own ([#2569](https://github.com/iray-tno/hozo/issues/2569)).

## User input

`TextField`, `CheckBox` and `RadioGroup` (`@hozo/ui`'s `Field`, `Input`, `Checkbox` and `RadioGroup`) write what the user enters to the data their `value` is bound to. The write is local. The agent receives it in the next action whose `context` reads the same path, and answers a rejected submit by setting the path `error` is bound to. `value` has to be a binding; a literal fails validation, because the control could never change.

A boolean can be computed from that data with A2UI's function calls, so a button can wait for a box to be ticked: `disabled: { "@call": "not", "args": { "value": { "@path": "/understood" } } }`. `src/functions.ts` has `and`, `or`, `not` and `required`.

Not implemented: the other functions, `sendDataModel`, client-side `checks`, and the other input types.

## Can a model use the catalog?

`scripts/agent-eval.mjs` gives a model the exported catalog schema and a short protocol summary, asks for a screen, then uses that screen in a browser: it fills fields, ticks boxes, presses buttons and compares the action that comes back. It calls the `claude` CLI, so it is not part of `test`.

Two runs of 14 requests each, on 2026-12-04:

| Model | Screens that worked |
| --- | ---: |
| Claude Haiku 5.5 | 27 of 28 |
| Claude Sonnet 5.5 | 28 of 28 |

The requests include a reply to a rejected form, adding a choice while the user is typing, and a button that waits for a box to be ticked.

What it changed in the catalog:

- **Function calls and `RadioGroup` were added for requests that failed every time without them.**
- **A component's description has to say what the component does not do.** Asked for a choice that is complete in one tap, Haiku used `RadioGroup` alone, which sends nothing. It did so in both runs. Once the description said so, it did so in one of two, which is the failure above.

Malformed JSON is the other failure seen: 3 answers of the 224 asked for while working on this.

### Can a model pick and bind a chart?

Run from this directory after `pnpm build`:

```sh
node scripts/agent-eval.mjs ../../artifacts/chart-run --charts haiku
```

Use an empty directory for a fresh sample. The same directory replays saved answers.
Without `--charts`, the CLI still offers only the base UI catalog and its usual tasks.

Both arms of [the comparison](scripts/agent-eval-charts.mjs) get the same extended
catalog and three rows at `/rows`. There is no A2UI `Table` component in the base
catalog. The control uses `Stack` and `Text` with a caption supplied for each row,
since `Text` could not yet display bound numbers in that run. The chart prompt
gives the intent, not the chart type.

| Request | Chart selected | Chart worked | Text worked |
| --- | --- | ---: | ---: |
| Compare cities | BarChart | 1/1 | 1/1 |
| Show a monthly trend | LineChart | 1/1 | 1/1 |
| Show each channel's share | PieChart | 1/1 | 1/1 |

Claude Haiku 5.5, one answer per request and arm (#2653). All six passed catalog
validation after the harness stripped a Markdown code fence from one text answer.
Chromium checked the titled plot and its accessible table, or the text rows, then
replaced the three rows with two different values and checked again. This small
sample shows the tasks are possible, not that success rates are equal. A second
model was unavailable at login and contributed no answers.

The [parity test](scripts/check-native-parity.test.mjs) replays the three chart
answers plus a hand-set donut variant without a model. In the Android host double
it supplies a width of 320, enables screen-reader mode and checks SVG paths, table
cell labels and the first increment after the update. It does not measure device
pixels or spoken output.

## On a device

On 2026-12-04 the same catalog and renderer ran in a React Native 0.87 release build on an Android 14 emulator, driven by real touches. A locked button opened when the agent updated the data, the agent replaced the screen with a form, and what was typed, ticked and chosen arrived in the submitted action. iOS and a physical device were not tried.

It found two things the tests here could not:

- **A catalog entry has to be rendered as a component, not called as a function.** Hozo's Native compiler can add a hook to it for `dark:` styles. Called as a function, it crashed the app when the agent replaced the screen.
- **An app that uses React Native's own Babel preset cannot bundle zod 4** without `@babel/plugin-transform-export-namespace-from`. Expo's preset has it.

## Measured verification

Run from repository root:

```sh
pnpm --filter @hozo/example-a2ui-spike test
pnpm audit --audit-level=high
node --test scripts/native-hosts.test.mjs scripts/turbo-source-inputs.test.mjs
```

Measured results:

- **`@hozo/example-a2ui-spike test`**: `vite build` succeeds (zero diagnostics from `hozo-catalog.tsx`), **13/13 tests pass**, `tsc -p . --noEmit` exits 0:
  - `scripts/check-runtime.test.mjs` (**8/8**): DOM-free engine/renderer, v1.0 vs v0.9.1 equivalence, reactive `updateDataModel` + null deletion + action dispatch, strict rejection of `className`/invalid tones/`Surface`, cycle & `allowedChildren` guards, JSON Schema 2020-12 export.
  - `scripts/check-web-a2ui.test.mjs` (**1/1**): real Vite production bundle in headless Chromium — verifies compiled Hozo DOM, zero `<a2ui-react-*>` custom elements, live `updateDataModel` unblock, click action dispatch, strict rejection, and `v0.9.1` compatibility.
  - `scripts/check-native-parity.test.mjs` (**4/4**): compiles the exact same `hozo-catalog.tsx` + `@hozo/ui` sources with `transformHozoSource` and real `@hozo/ui/src/theme.css` (`HTMLElement === undefined`, `document === undefined`), and compares resolved styles against Chromium across all 5 components (`Card`, `Stack` col/row, `Text` heading/body/caption, `Alert`, `Button` locked + live in-place unlocked) plus identical dispatched `action` payloads (`approve_release`, `rollback_release`).
- **Security audit**: `pnpm audit --audit-level=high` exits 0 (0 high, 0 critical; zero changes to `pnpm-workspace.yaml`).
- **Native host guardrail**: `scripts/native-hosts.test.mjs` confirms zero HTML elements in any module React Native can load.

## Recommendation for Phase 2 (`#2251`)

If Phase 2 (`@hozo/a2ui`) is approved after the Phase 1 checkpoint:

1. **Ship Hozo's own minimal, DOM-free A2UI v1.0 (+ v0.9.1) renderer and catalog in `@hozo/a2ui`** instead of wrapping `@a2ui/react` + `a2ui-react-native-renderer`. It avoids Zod 3 (`GHSA-mrhx-c7xc-m3w5`), `lit`, `<a2ui-react-*>` Custom Elements, and maintaining two divergent catalogs.
2. **Evaluate `#2251`'s adoption stop condition** before committing a Phase 2–4 PR budget: this spike proves the technical fit is clean (~1k LOC runtime, exact Web/Native token parity across both initial render and live in-place updates after [#2284](https://github.com/iray-tno/hozo/pull/2284)), so the remaining question for `#2251` is strictly strategic priority and external A2UI adoption.

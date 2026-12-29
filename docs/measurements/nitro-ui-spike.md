# NitroUI v0.3.0 Lowering Spike (`#2532`)

Measured on `2026-12-03` against [`margelo/nitro-ui@0.3.0`](https://github.com/margelo/nitro-ui)
(`nitro-ui-renderer@0.3.0`, `nitro-ui-bundler@0.3.0`, MIT) and `tailwindcss@4.3.3` on Hozo `main`.

## On an Android emulator (2026-12-08, #2611)

The first run on a real NitroUI app, not the mock host.

**Setup.**
- App: `create-nitro-ui@0.4.0` (`nitro-ui-renderer`, `nitro-ui-bundler`, `nitro-ui-cli` 0.4.0).
- Device: an Android 36 `google_apis` x86_64 emulator, built on Windows.
- Integration: `@hozo/nitro-ui` listed in `app.json` `bundler.plugins`, with the default `accessibility: 'off'`.
- Screen: `examples/nitro-ui-spike/src/sample-screen.tsx`, unchanged, as the Home tab. Its image is a 320×180 PNG.

**Results.**
- **Plugin.** It ran inside `nitro-ui-bundler`. Its four `A11Y_NAME_NOT_FORWARDED` warnings appeared in the dev server's output with file and line. They name the Heading, Image, TextInput and Button.
- **Screen.** It rendered, with every channel as expected:
  - the linear gradient with only its top corners rounded, and the shadows;
  - the bordered card, and the image cropped to its rounded box;
  - the input, the transformed dot, and the one-line truncated text;
  - safe-area padding.
- **Behaviour.** Tapping *Save note* toggled `busy`, and the button dimmed to `opacity: 0.5`. Switching the system to dark mode (`cmd uimode night yes`) repainted the background, card, border and input.

**The mock host could not show two problems. Both are fixed in this lowering:**
- **`ScrollView`.** A NitroUI `ScrollView` is only the viewport. Android throws `ScrollView only accepts ScrollViewContent` on any other child. The children are now wrapped in one `ScrollViewContent`.
- **`Image`.** A NitroUI `Image` drew a `cover` image outside its own box. An `Image` now gets `overflow: 'hidden'` unless the author sets `overflow`. React Native and the Web both crop there.

**NitroUI problems found, not hozo's:**
- **Shadows and dev reload.** In a Debug build, the dev reload animation draws the old screen into a software canvas. NitroUI's shadow code throws on a software canvas (`Android shadows require a hardware-accelerated Canvas`). So a reload away from any screen with `boxShadow` crashes, or leaves the old bundle on screen. A cold start draws the same shadows correctly.
- **TextInput in dark mode.** The text stays black in dark mode. margelo/nitro-ui#1179 fixed it in `0.6.0` (merged 2026-12-10). The lowering targets `0.7.0` since #2619, but no device has run it since, so the fix has not been seen here.

## Update: `0.8.0` (2026-12-27, #2619)

Compared the published npm packages for 0.7.0 and 0.8.0. The entire
`nitro-ui-bundler/src` tree is identical. The renderer adds
[`location(inView)`](https://github.com/margelo/nitro-ui/pull/1108) on gesture recognizers
and [`useViewSize`](https://github.com/margelo/nitro-ui/pull/1600). Neither changes
the props Hozo emits. The tap mock now passes the recognizer and view, as both
versions do. The sample checks that the wrapper calls `onSave()` once without
forwarding either native object.

The first check against the published renderer rejected the sample and all
13 catalog rows that used `Image`. The local contract allowed `unknown`, but
NitroUI's `image` prop does not accept a URL string. The sample now takes a
bundled asset, and the mock checks that the loader reaches the host unchanged.
The compiler still passes `src` through. It does not download images.

The check also exposed a counting error. A bare image already has
`overflow: 'hidden'` for clipping. Comparing against an image without that
default credited nine utilities for the same output: `bg-none`, `block`,
`border-solid`, `flex`, `inline-flex`, `scale-z-100`, `transform`,
`transform-cpu` and `transform-gpu`. Comparing with a compiled bare image
counts those as no-ops. The four `object-*` utilities still change `resizeMode`.

| Tailwind catalog (23,286 entries) | Previous count | Corrected count |
| --- | ---: | ---: |
| Standalone covered | 4,589 | 4,580 |
| Covered with context | 6,658 | 6,649 |
| Standalone refusals | 18,697 | 18,697 |
| Deliberate no-ops | 0 | 9 |
| Silent drops | 0 | 0 |

`pnpm --filter @hozo/example-nitro-ui-spike measure` checked all 6,649
outputs against the local contract. For an independent check, I kept the
generated `all.tsx` and the sample transformed with default options in a
separate project with `nitro-ui-renderer@0.8.0` and `@types/react@19.2.18`.
TypeScript 7.0.2 (`strict`, `jsx: react-jsx`, `moduleResolution: bundler`,
`skipLibCheck`, no path aliases) accepted both. It rejected the negative
controls for per-side borders and accessibility labels.

**WAIT.** [Accessibility props](https://github.com/margelo/nitro-ui/issues/838)
are still missing. The experimental plugin keeps `accessibility: 'off'` by default.
This check did not run a native app, so the Android observations below remain
specific to the 0.4.0 run.

## Update: `0.7.0` (2026-12-21, #2619)

The contract and the lowering now target `nitro-ui-renderer@0.7.0` and `nitro-ui-bundler@0.7.0`. Here is what changed between `v0.4.0` and `v0.7.0` in what the lowering uses: the renderer's `src/types`, `src/components` and `src/specs`, and the bundler's `plugins.ts`.

- **`scaleZ` is gone** from the transform style props. `scale-z-*` is now refused with a diagnostic, not emitted. A flat view shows no z scale without perspective, but the author asked for one. A uniform `scale-*` still lowers to `scale`.
- **A plugin's context gained `target`** (`'app' | 'widget'`). The plugin reads none of the context, so only its type changed.
- **Used by nothing here yet:** an `Image` can show a system symbol (`{ sfSymbol }` / `{ materialSymbol }`), and gestures gained `shouldRecognizeSimultaneouslyWith` and related settings. A `ScrollView` exposes its `panGestureRecognizer`. `TextInput` no longer needs a root made by `renderRoot()`, and `Fonts` gained `hasFont`, `expectFont` and `rejectFont`.
- `LayoutStyleProps` and the other files under `src/types` are unchanged.

The catalog measurement was run again, against the lowering on `main` before this change and after it:

| | `main` (0.4.0) | 0.7.0 |
| --- | ---: | ---: |
| Standalone covered | `4,610` | `4,589` |
| Total covered (with composed context) | `6,679` | `6,658` |
| Refused (standalone) | `18,676` | `18,697` |
| Silent drops | `0` | `0` |
| `tsc` against the contract | all accepted | `6,658 / 6,658` accepted |

The 21 entries that moved are the `scale-z-*` classes. The section 1 table below is still the 0.3.0 run. Its standalone count was already 8 lower than `main`'s, because it lists the deliberate no-ops separately.

**Not checked:** no emulator has run 0.7.0. That covers the `TextInput` dark-mode fix (#1179) and the `ScrollViewContent` and `Image` workarounds above. Accessibility is still missing from 0.7.0: margelo/nitro-ui#838 is open, so the default stays `accessibility: 'off'` and the verdict stays WAIT.

## Update: `0.4.0` (2026-12-06, #2586)

The contract and the lowering now target `nitro-ui-renderer@0.4.0`. The catalog measurement below was run again against it, and every number in section 1 is unchanged: 0.4.0 closes none of the gaps listed in section 4. The latency in section 2 was not measured again; it is still the 0.3.0 run.

What 0.4.0 changed that the lowering uses:

- A `Text` that is always one line (`truncate`, `line-clamp-1`, `whitespace-nowrap`, with no condition on the line limit) gets `iosRenderer="core-text"`, the single-line iOS renderer 0.4.0 added. It is fixed when the view mounts, which is why a conditional line limit keeps the default.
- The contract gained `onScroll` on `ScrollView`, `androidEnableHardwareBitmap` on `Image` and `androidBoxShadowRenderer` on `View`. The lowering emits none of them.

Accessibility, the reason for the verdict, is still missing from 0.4.0. It is under review upstream as a stack of pull requests on margelo/nitro-ui#838.

## Accessibility against the proposed upstream API (#2586)

The lowering now writes accessibility props in the shape proposed on margelo/nitro-ui#838, pinned at commit `1325fbf3` of the stack (#861 to #877). The props use web names, the vocabulary `hozo_ir` already keeps, so most of the work is a rename. The code is in [`crates/hozo_native/src/nitro_ui/accessibility.rs`](../../crates/hozo_native/src/nitro_ui/accessibility.rs); the contract's `AccessibilityProps` is copied from that commit.

| Hozo | Proposed NitroUI prop |
| --- | --- |
| `Heading`, `Button`, `Link`, `List`, `ListItem`, `Fieldset`, a named `Image` | `role`: `heading`, `button`, `link`, `list`, `listitem`, `group`, `img` |
| `role` / `accessibilityRole` | `role`, when the proposal has that role |
| `accessibilityLabel`, `aria-label`, an `Image`'s `alt` | `aria-label` |
| `accessibilityHint` | `accessibilityHint` |
| `accessibilityState` and `disabled` | `aria-disabled`, `aria-selected`, `aria-checked`, `aria-expanded`, `aria-busy` |
| `accessibilityValue` | `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext` |
| A pressable, a named `Image` | `accessible`, so it reads as one element |

What the proposal has no word for is reported with `A11Y_NAME_NOT_FORWARDED` rather than dropped:

- **Landmarks:** `Nav`, `Main`, `Header`, `Footer`, `Aside`, `Article` and `Figure` (`navigation`, `main`, `banner`, `contentinfo`, `complementary`, `article`, `figure`). The proposed role list has none of them.
- **Other ARIA roles** outside the list, such as `tabpanel`, `option` and `listbox`.
- **Live regions** (`accessibilityLiveRegion`). Announcements are a separate issue upstream, margelo/nitro-ui#1021.
- **A heading's level.** The proposal has `role="heading"` and no level, so this is not reported; screen readers say "heading" without the number.

The sample screen, with a heading, a named image, a labelled text field and a button, now compiles with no diagnostics, where 0.3.0 gave a warning on each. Its output type-checks against the proposed props.

**When the stack merges**, replace the contract's `AccessibilityProps` with the released types and run `pnpm --filter @hozo/example-nitro-ui-spike test`. A renamed prop then fails `tsc` on the sample screen. The verdict stays WAIT until then.

## Verdict: **WAIT (technically viable, gated on upstream NitroUI accessibility API)**

`hozo_ir` maps cleanly and faster to NitroUI's 3-channel prop model (`layout` / `style` / top-level `Text`
props) than to React Native's `StyleSheet` + `boxShadow` + gradient workarounds, and `nitro-ui-bundler`'s
Rolldown plugin seam (`app.json` `bundler.plugins`) is significantly simpler than Metro. However,
`nitro-ui-renderer@0.3.0` exposes **zero accessibility properties** (`accessibilityLabel`, `role`,
`accessibilityState`, `accessibilityValue`, `accessibilityLiveRegion`) on its native views and lacks core
primitives (`Modal`/`Portal`, `Pressable`, `SVG`/`Skia`, per-side borders, logical RTL spacing, text
decoration/italic/weights outside 400–700). Under Hozo's accessibility-first invariant, a production
`@hozo/nitro-ui` target should wait until upstream NitroUI ships an accessibility prop surface.

## What was built and measured

- **Experimental compiler lowering**: [`crates/hozo_native/src/nitro_ui.rs`](../../crates/hozo_native/src/nitro_ui.rs)
  + N-API binding [`crates/hozo_napi/src/nitro_ui.rs`](../../crates/hozo_napi/src/nitro_ui.rs)
  + `@internal` JS export `compileNitroUi` in [`packages/compiler/src/index.ts`](../../packages/compiler/src/index.ts).
- **Contract, Rolldown plugin, and runtime harness**: [`examples/nitro-ui-spike/`](../../examples/nitro-ui-spike/README.md)
  - TypeScript contract extracted verbatim from `margelo/nitro-ui@0.3.0` (zero nightly/alpha external
    dependencies added to `pnpm-lock.yaml`, keeping `pnpm audit` at 0 high/critical).
  - Rolldown plugin prototype (now [`@hozo/nitro-ui`](../../packages/nitro-ui/README.md), #2611) matching `packages/bundler/src/plugins.ts`'s
    `(context: { root, platform, mode }, options) => RolldownPlugin` contract.
  - Multi-primitive sample screen (`src/sample-screen.tsx`) compiled 3 ways (Web, React Native, NitroUI),
    verified with `tsc --noEmit` (including negative control), and executed live via `react-test-renderer`
    with `useColorScheme()` dark-mode switching, `useSafeAreaInsets()`, and `TapGestureRecognizer.onTap()`.

## Measured numbers

Command: `pnpm --filter @hozo/example-nitro-ui-spike measure`

### 1. Full Tailwind v4.3.3 catalog (`getClassList()`, `23,286` entries)

| Metric | NitroUI v0.3.0 Spike | Notes |
| --- | ---: | --- |
| Total Tailwind catalog entries | `23,286` | Same denominator as `@hozo/tailwind-conformance` |
| Standalone covered (single class) | `4,602` (`19.8%`) | Lowered cleanly on `View`, `Text`, or `Image` |
| Composed-context covered | `+2,069` | `from-*`/`via-*`/`to-*` (`bg-linear-to-r`), `shadow-*` (`shadow-md`), `inset-shadow-*`, `ring-*`, `inset-ring-*`, named `leading-*` (`text-base`) |
| **Total covered (standalone + composed)** | **`6,671` (`28.6%`)** | Every single output type-checked by `tsc` |
| Deliberate no-ops | `8` | `flex`, `block`, `inline-flex`, `border-solid`, `transform`, `transform-cpu`, `transform-gpu`, `bg-none` |
| Explicitly refused (standalone) | `18,676` | Emits `WEB_ONLY_PROPERTY_ON_NATIVE` / `NOT_WIRED_ON_NATIVE` |
| Explicitly refused (even with composed context) | `16,607` | True v0.3.0 surface boundary |
| **Silent drops** | **`0`** | Every uncompiled class or modifier emits a diagnostic |
| **Bulk `tsc --noEmit` verification** | **`6,671 / 6,671` accepted (`0` rejected)** | Verified against `nitro-ui-renderer@0.3.0` contract types |

### 2. Compile latency (`sample-screen.tsx`, 200 warm iterations)

| Backend | Mean per compile | Relative to React Native |
| --- | ---: | --- |
| `compile` (Web) | `2.669 ms` | `0.85x` |
| `compileNative` (React Native) | `3.153 ms` | `1.00x` |
| `compileNitroUi` (NitroUI spike) | **`1.130 ms`** | **`0.36x` (`2.8x` faster)** |

NitroUI lowering avoids React Native's `StyleSheet.create`, gradient overlay `<View>` wrappers, and
cross-platform shadow translation layers because `nitro-ui-renderer` accepts packed 32-bit `0xRRGGBBAA`
integers, native `LinearGradientBackground`, native `boxShadow[]`, `maskedCorners`, and flat transform
properties directly on views.

### 3. Top covered namespaces (standalone + composed)

| Namespace | Total | Standalone | Composed | Refused |
| --- | ---: | ---: | ---: | ---: |
| `inset` | `1,468` | `630` | `578` | `260` |
| `text` | `614` | `310` | `0` | `304` |
| `from` / `to` / `via` | `937` | `0` | `907` | `30` |
| `shadow` | `302` | `10` | `289` | `3` |
| `ring` | `594` | `6` | `290` | `298` |
| `border` | `3,369` | `294` | `0` | `3,074` |
| `bg` | `394` | `289` | `0` | `104` |
| `translate` | `444` | `282` | `0` | `162` |
| `max` / `min` | `628` | `548` | `0` | `80` |
| `top` / `right` / `bottom` / `left` | `500` | `496` | `0` | `4` |
| `gap` | `105` | `105` | `0` | `0` |
| `rounded` | `150` | `90` | `0` | `60` |
| `scale` | `90` | `89` | `0` | `1` |

### 4. Where NitroUI v0.3.0 diverges from React Native (top refused families)

Excluding Web-only families already refused on React Native (`mask-*` `6,320`, `scroll-*` `1,157`,
`scrollbar-*` `588`, `drop-*` `298`, `stroke-*` `296`, `accent-*` `292`, `fill-*` `292`, `caret-*` `291`),
the NitroUI-specific gaps in v0.3.0 are:

| Gap category | Refused entries / impact | Reason in `nitro-ui-renderer@0.3.0` |
| --- | --- | --- |
| **Accessibility API** | **Blocks all accessible primitives (`Button`, `Heading`, `TextInput`, `Image`, landmarks)** | Zero accessibility props (`accessibilityLabel`, `role`, `accessibilityState`, `accessibilityValue`, `accessibilityLiveRegion`) on native views; flagged with `A11Y_NAME_NOT_FORWARDED` |
| **Per-side & styled borders** | `3,074` (`border-*`) + `308` (`divide-*`) | `layout.borderWidth` and `style.borderColor` are uniform only; no `borderTopWidth`/`borderTopColor`/`borderStyle: 'dashed'` |
| **Outlines** | `313` (`outline-*`) | No outline properties on `StyleProps` |
| **Text styling beyond 7 props** | `301` (`decoration-*`) + `text-*` extras + `italic` / weights outside 400–700 / `tracking-*` / `uppercase` | `Label` only exposes `color`, `fontSize`, `fontWeight` (`regular`/`medium`/`semibold`/`bold`), `lineHeight`, `textAlign`, `numberOfLines`, `ellipsizeMode`, `font`; `children` is `string \| string[]` only |
| **TextInput gaps** | `291` (`placeholder-*`) + controlled `value`, `secureTextEntry`, `keyboardType` | `<TextInput>` is uncontrolled (`defaultValue` + `onBeforeTextChange`) and has no `placeholderTextColor` |
| **Percentage transforms** | `162` (`translate-*`) | `translateX`/`translateY` take numeric points only (no `%`) |
| **Directional logical RTL edges** | `ps-*`/`pe-*`/`ms-*`/`me-*`/`start-*`/`end-*` | `LayoutStyleProps` has physical `left`/`right` only (Hozo safely lowers symmetric `px-*`/`mx-*`/`inset-x-*` because LTR === RTL, and refuses directional RTL edges) |
| **Missing layout props** | `76` (`basis-*`), `hidden` (`display: 'none'`), `z-*`, `grid` | Not in the 43-property `LayoutStyleProps` surface (`setHidden` is imperative only) |
| **Missing host primitives** | `Modal`/`Portal`, `Dialog`, `SVG`/`Skia`, horizontal `ScrollView`, native `Pressable` focus/hover states | Renderer v0.3.0 exports only `View`, `Text`, `TextInput`, `Image`, `ScrollView`, `List`, `MaskedView` |

## Strengths where NitroUI already fits Hozo better than React Native

1. **Packed `0xRRGGBBAA` integers**: `nitro-ui-renderer`'s `normalizeColor` does not parse `oklch(...)` at
   runtime, whereas Hozo's compile-time OKLCH -> sRGB resolver emits literal `0xRRGGBBAA` numbers directly
   (zero runtime colour parsing).
2. **Native `LinearGradientBackground` & `boxShadow[]` & `maskedCorners`**: Hozo lowers Tailwind
   `bg-linear-*`, `shadow-*`, `inset-shadow-*`, `ring-*`, and `rounded-t-*` directly into first-class native
   view props without wrapper views or `react-native-linear-gradient`.
3. **Built-in `useColorScheme()` and `useSafeAreaInsets()`**: Zero extra peer dependencies (`react-native-safe-area-context`
   not required) for `dark:` and `env(safe-area-inset-*)`.
4. **Rolldown bundler plugin API**: `nitro-ui-bundler@0.3.0` accepts standard Rolldown transform plugins in
   `app.json` (`bundler.plugins`), avoiding Metro resolver/transformer hacks.

## Re-evaluation trigger

Revisit a production `@hozo/nitro-ui` package (promoting `hozo_native` to a shared target trait rather
than duplicating lowering code) once `margelo/nitro-ui` ships:

1. Native accessibility props (`accessibilityLabel`, `role`, `accessibilityState`, `accessibilityValue`,
   `accessible` / `accessibilityElementsHidden`) on `View`, `Text`, `TextInput`, and `Image`.
2. Stable `react` peer range (no exact `19.3.0` + `nitro-core@1.0.0-alpha.nightly.*` pin).
3. Core UI layout/typography parity: `display: 'none'`, per-side borders, logical RTL spacing
   (`paddingStart`/`paddingEnd`/`marginStart`/`marginEnd`), `Text` decoration/italic/weight range, and
   `Modal`/`Portal` presentation.

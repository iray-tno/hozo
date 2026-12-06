# NitroUI v0.3.0 Lowering Spike (`#2532`)

Measured on `2026-12-03` against [`margelo/nitro-ui@0.3.0`](https://github.com/margelo/nitro-ui)
(`nitro-ui-renderer@0.3.0`, `nitro-ui-bundler@0.3.0`, MIT) and `tailwindcss@4.3.3` on Hozo `main`.

## Update: `0.4.0` (2026-12-06, #2586)

The contract and the lowering now target `nitro-ui-renderer@0.4.0`. The catalog measurement below was run again against it, and every number in section 1 is unchanged: 0.4.0 closes none of the gaps listed in section 4. The latency in section 2 was not measured again; it is still the 0.3.0 run.

What 0.4.0 changed that the lowering uses:

- A `Text` that is always one line (`truncate`, `line-clamp-1`, `whitespace-nowrap`, with no condition on the line limit) gets `iosRenderer="core-text"`, the single-line iOS renderer 0.4.0 added. It is fixed when the view mounts, which is why a conditional line limit keeps the default.
- The contract gained `onScroll` on `ScrollView`, `androidEnableHardwareBitmap` on `Image` and `androidBoxShadowRenderer` on `View`. The lowering emits none of them.

Accessibility, the reason for the verdict, is still missing from 0.4.0. It is under review upstream as a stack of pull requests on margelo/nitro-ui#838.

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
  - Rolldown plugin prototype (`src/plugin.ts`) matching `packages/bundler/src/plugins.ts`'s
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

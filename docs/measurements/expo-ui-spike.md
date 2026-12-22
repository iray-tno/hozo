# `@expo/ui@58.2.0` Lowering Spike (`#2529`)

Measured on `2026-12-22` against published [`@expo/ui@58.2.0`](https://www.npmjs.com/package/@expo/ui)
(`@expo/ui/swift-ui`, `@expo/ui/swift-ui/modifiers`, `@expo/ui/jetpack-compose`,
`@expo/ui/jetpack-compose/modifiers`, MIT) and `tailwindcss@4.3.3` on Hozo `main`.

## Verdict: **WAIT for full-tree lowering (Track A-1); GO for scoped native controls (Track A-2)**

Compiling entire Hozo `<View>` / `<Text>` / `<ScrollView>` screens directly into `@expo/ui@58.2.0`
SwiftUI and Jetpack Compose trees is fast (~`0.95 ms` per screen, `2.6x` faster than React Native
`compileNative`) and coexists cleanly with arbitrary JS state libraries (Redux / `useSyncExternalStore`)
and foreign React Native components (`<Host>` coalescing + `<RNHostView>`).

However, **full-tree replacement of Yoga/React Native is not viable for general Hozo screens today**:

1. **Narrow Tailwind coverage with platform asymmetry:** `@expo/ui/swift-ui` covers **`16.4%`**
   (`3,814 / 23,286`) and `@expo/ui/jetpack-compose` covers **`13.3%`** (`3,091 / 23,286`) — roughly
   half of NitroUI v0.7.0 (`28.6%` in [`nitro-ui-spike.md`](nitro-ui-spike.md)). Worse, the missing
   classes are everyday app-layout utilities (`margin`, `position: absolute` + `inset-*`, per-side
   borders, SwiftUI percentage sizes / `flex-wrap` / `justify-between`, Compose `max-w-*` / `aspect-*`
   / gradients), and the **intersection** supported by both iOS and Android is smaller still.
2. **Android accessibility regression:** Under Hozo's accessibility-first invariant,
   `@expo/ui/jetpack-compose@58.2.0`'s `semantics()` modifier exposes only `contentDescription` and
   `contentType` — no `heading()`, no roles, no hints, no `accessibilityState`, and no `liveRegion`.
   A `<Heading>` compiled to Compose loses heading semantics for TalkBack.
3. **Host primitive gaps:** Both platforms require `useNativeState()` (`ObservableState<string>`)
   on text fields (refusing React controlled `value={state}`), and `@expo/ui/swift-ui`'s `<Image>`
   only accepts SF Symbols, asset catalogs, or synchronous local `file://` `uiImage` reads (no remote
   HTTP(S) URLs).

**Recommended path:** Do **not** promote a full-tree `@hozo/expo-ui` compiler target or Metro plugin.
Instead, evaluate **Track A-2** — selectively backing native platform controls (`DatePicker`, `Picker`,
`BottomSheet`, `Menu`/`ContextMenu`, `Switch`, `Slider`) inside `@hozo/form` and `@hozo/patterns`
with `@expo/ui`, while keeping React Native / Yoga for layout, remote images, controlled inputs, and
full VoiceOver/TalkBack semantics.

## What was built and measured

- **Experimental compiler lowering (Layer 1):**
  - [`crates/hozo_native/src/expo_ui.rs`](../../crates/hozo_native/src/expo_ui.rs) (shared `<Host>`
    coalescing, `<RNHostView>` foreign-JSX bridging, TDZ-safe `useNativeState` prelude handling,
    color/shadow/filter helpers, unit tests)
  - [`crates/hozo_native/src/expo_ui/swift_ui.rs`](../../crates/hozo_native/src/expo_ui/swift_ui.rs)
    (inside-out SwiftUI modifier lowering matching `@expo/ui`'s `transformStyle.ios.js`)
  - [`crates/hozo_native/src/expo_ui/jetpack_compose.rs`](../../crates/hozo_native/src/expo_ui/jetpack_compose.rs)
    (outside-in Compose modifier lowering matching `@expo/ui`'s `transformStyle.android.js`)
  - [`crates/hozo_napi/src/expo_ui.rs`](../../crates/hozo_napi/src/expo_ui.rs) + `@internal`
    `compileExpoUi` export in [`packages/compiler/src/index.ts`](../../packages/compiler/src/index.ts)
- **Contract, Redux coexistence sample, and measurement harness (Layer 2):**
  [`examples/expo-ui-spike/`](../../examples/expo-ui-spike/README.md)
  - Verbatim TypeScript contracts extracted from the published `@expo/ui@58.2.0` package tarball
    (`swift-ui`, `swift-ui/modifiers`, `jetpack-compose`, `jetpack-compose/modifiers`, zero external
    `@expo/ui` dependency added to `pnpm-lock.yaml`, keeping `pnpm audit` at 0 high/critical).
  - Realistic multi-primitive sample screen (`src/sample-screen.tsx`) backed by a Redux-style external
    store (`src/store.ts`, `useSyncExternalStore`) and a foreign React Native sibling component
    (`src/foreign-badge.tsx`), compiled 4 ways (Web, React Native, SwiftUI, Jetpack Compose), verified
    under strict `tsc --noEmit` (including negative controls), and executed live via
    `react-test-renderer` on both SwiftUI and Jetpack Compose mock hosts.

## Measured numbers

Commands:
- `pnpm --filter @hozo/example-expo-ui-spike test`
- `pnpm --filter @hozo/example-expo-ui-spike measure`

### 1. Full Tailwind v4.3.3 catalog (`getClassList()`, `23,286` entries)

| Metric | `@expo/ui@58.2.0` SwiftUI (iOS) | `@expo/ui@58.2.0` Compose (Android) | NitroUI v0.7.0 (`#2532`, reference) |
| --- | ---: | ---: | ---: |
| Total Tailwind catalog entries | `23,286` | `23,286` | `23,286` |
| Standalone covered (single class) | `2,355` (`10.1%`) | `2,495` (`10.7%`) | `4,589` (`19.7%`) |
| Composed-context covered | `+1,459` | `+596` | `+2,069` |
| **Total covered (standalone + composed)** | **`3,814` (`16.4%`)** | **`3,091` (`13.3%`)** | **`6,658` (`28.6%`)** |
| Deliberate no-ops | `12` | `12` | `8` |
| Explicitly refused (standalone) | `20,919` | `20,779` | `18,697` |
| Explicitly refused (even with context) | `19,460` | `20,183` | `16,620` |
| **Silent drops** | **`0`** | **`0`** | **`0`** |
| **Bulk `tsc --noEmit` verification** | **`3,814 / 3,814` (`0` rejected)** | **`3,091 / 3,091` (`0` rejected)** | **`6,658 / 6,658` (`0` rejected)** |

Composed-context entries:
- **SwiftUI (`+1,459`):** `from-*`/`via-*`/`to-*` with `bg-linear-to-r` (`865`), `decoration-*` with `underline` (`291`), `shadow-*` colour with `shadow-md` (`289`), `leading-*`/`tracking-*` with `text-base` (`12`), `border-dashed`/`border-dotted` with `border` (`2`).
- **Jetpack Compose (`+596`):** `shadow-*` colour with `shadow-md` (`289`), `inset-shadow-*` colour with `inset-shadow-sm` (`289`), `leading-*`/`tracking-*` with `text-base` (`17`), `flex-wrap` with `flex-row` (`1`, upgrades `<Row>` to `<FlowRow>`).

### 2. Compile latency (`sample-screen.tsx`, 200 warm iterations)

| Backend | Mean per compile | Relative to React Native |
| --- | ---: | --- |
| `compile` (Web) | `2.011 ms` | `0.80x` |
| `compileNative` (React Native) | `2.526 ms` | `1.00x` |
| `compileExpoUi` (`swift-ui`) | **`0.949 ms`** | **`0.38x` (`2.66x` faster)** |
| `compileExpoUi` (`jetpack-compose`) | **`0.962 ms`** | **`0.38x` (`2.63x` faster)** |

### 3. Platform asymmetry: SwiftUI vs Jetpack Compose in `@expo/ui@58.2.0`

`@expo/ui@58.2.0` ships two largely independent modifier surfaces (its universal `@expo/ui` entry
exposes only 14 `UniversalStyle` keys). Measuring both targets against the same Tailwind catalog
reveals sharp iOS/Android divergence:

| Capability / Namespace | SwiftUI (`@expo/ui/swift-ui`) | Jetpack Compose (`@expo/ui/jetpack-compose`) | Impact on cross-platform Hozo code |
| --- | --- | --- | --- |
| Corner radii (`rounded-*`, `150` entries) | `10 / 150` (uniform only; `rounded-t-*` refused) | **`150 / 150`** (`Shapes.RoundedCorner({ topStart, ... })`) | Per-corner cards work on Android, refused on iOS |
| Linear gradients (`from`/`via`/`to`, `937` entries) | **`865` covered** (`ShapeStyle` `linearGradient`) | `0` covered (solid `ColorValue` `background()` only) | Gradient banners work on iOS, refused on Android |
| Fractional widths/heights (`w-*`/`h-*`) | `49 / 86` `w`, `36 / 74` `h` (points + `w-full`/`h-full` only) | **`75 / 86` `w`, `62 / 74` `h`** (`fillMaxWidth(fraction)`) | `w-1/2` works on Android, refused on iOS |
| `max-w-*` / `max-h-*` (`314` entries) | **`170 / 314`** (`frame({ maxWidth })`) | `0 / 314` (no `maxWidth`/`maxHeight` modifier) | Responsive max-width containers refused on Android |
| `aspect-*` | Supported (`aspectRatio({ ratio })`) | Refused (no `aspectRatio` modifier) | Media cards refused on Android |
| `flex-wrap` & `justify-between` | Refused (`VStack`/`HStack` have neither without `<Spacer />` rewriting) | Supported (`FlowRow`, `horizontalArrangement="spaceBetween"` — though cannot combine with `spacedBy`) | Common toolbar/tag-row layouts diverge |
| CSS filters (`blur`, `brightness`, `contrast`, `saturate`, `hue-rotate`, `grayscale`, `invert`) | 7 native modifiers | `blur` only | Visual filter utilities diverge |
| `decoration-*` (`301` entries) & `uppercase`/`lowercase` | **`291` covered** + `textCase()` | `0` covered (`TextDecoration` has no color/style; no `textCase`) | Styled links & labels diverge |
| `inset-shadow-*` (`293` entries) | Refused (`shadow()` is drop-only) | **`293` covered** (`innerShadow(shape, config)`) | Inset shadows work only on Android |
| `Image` remote URLs (`https://...`) | **Refused** (`uiImage` is sync local `file://` only; SF Symbols & asset catalogs supported) | **Supported** (`source={{ uri }}`, `contentScale`) | Remote images on iOS must bridge through `<RNHostView>` |
| `ScrollView` indicator visibility | Supported (`scrollIndicators('never', ...)`) | **Refused** (`verticalScroll()` has no indicator flag) | Scroll chrome differs |
| Accessibility | `accessibilityLabel`, `accessibilityHint`, `accessibilityValue`, `accessibilityHidden`, `accessibilityElement`, `accessibilityAddTraits` (`isHeader`, `isButton`, `isLink`, ...) — no live regions or arbitrary `accessibilityState` | `semantics({ contentDescription, contentType })` only — **no `heading()`, no roles, no hints, no states, no live regions** | **Blocks accessible `<Heading>` and semantic controls on Android** |

### 4. Shared structural gaps (absent on BOTH targets)

| Gap category | Refused entries / impact | Reason in `@expo/ui@58.2.0` |
| --- | --- | --- |
| **CSS `margin` (`m-*`, `mx-*`, `my-*`, `mt-*`, ...)** | Refused on both targets | Neither SwiftUI nor Compose has a margin modifier (SwiftUI/Compose rely on parent `spacing`/`spacedBy` or outer `padding`) |
| **Absolute positioning & insets (`absolute`, `top-*`, `inset-*`)** | `1,468` (`inset-*`) + `top`/`right`/`bottom`/`left` | Declarative stacks have no Yoga-style `position: 'absolute'` overlay coordinates |
| **Per-side borders & dividers** | `3,074` (`border-*`) + `308` (`divide-*`) | Uniform border only; Compose `border()` lacks a shape parameter (rounded borders require a 5-modifier `clip -> background -> paddingAll -> clip -> background` stack matching `transformStyle.android.js`) |
| **Controlled `TextInput` (`value={state}`)** | Refused on both targets | Both SwiftUI `TextField` and Compose `BasicTextField` take `ObservableState<string>` created via `useNativeState()`. Uncontrolled `defaultValue` lowers cleanly (using a `useRef(false)` first-render guard for non-literal expressions to avoid `hookSlot` TDZ when initialized from local `const` selectors), while controlled `value={state}` has no one-to-one mapping |
| **Interactive states (`hover:`, `active:`, `focus:`) & `ring-*` / `outline-*`** | `594` (`ring-*`) + `313` (`outline-*`) + unwired variants | No press/focus/hover style callback channel on native SwiftUI/Compose views |
| **Modifier-order fragility** | Structural | SwiftUI applies modifiers inside-out while Compose applies them outside-in; conditional modifier spreads (`...(dark ? [...] : [])`) must respect opposite box-model pipelines per platform |

## JS state & foreign React Native coexistence (verified live)

In `examples/expo-ui-spike/scripts/check-expo-ui.test.mjs`, `sample-screen.tsx` was compiled to both
`@expo/ui/swift-ui` and `@expo/ui/jetpack-compose` and executed in `react-test-renderer`:

- **Single-`<Host>` coalescing:** The entire 12-primitive screen lowers into **`hostCount === 1`**
  (`<Host style={{ flex: 1 }}>`), avoiding per-primitive `UIHostingController` / `ComposeView` overhead.
- **Redux-style external store (`useSyncExternalStore`):** Because Track A keeps React in JavaScript,
  dispatching actions into an external Redux-style store (`createNotesStore`) reactively updates both
  native SwiftUI/Compose views (`Text`, `Button` `disabled`/`enabled` + `opacity`/`alpha`) and foreign
  React Native siblings without any native-state bridge lock-in.
- **Foreign RN bridging (`<RNHostView>`):** `<ForeignSyncBadge>` inside the Hozo tree automatically
  lowers to `<RNHostView matchContents><ForeignSyncBadge ... /></RNHostView>` (`rnHostViewCount === 1`).
  Any nested Hozo primitive inside a foreign RN component opens a fresh `<Host matchContents>`
  (`hostCount === 2`, verified in Rust unit tests).
- **TDZ-safe `useNativeState` initialization:** Non-literal `defaultValue={draftTitle}` (where
  `draftTitle` is a local `const` returned by `useStoreSelector`) caught a real Temporal Dead Zone
  error when hoisted naively to `hookSlot`. Deferring first-render `.set(expr)` via `useRef(false)`
  resolved the TDZ cleanly for both strict `tsc` and live execution.

## Not checked & re-evaluation trigger

- **Not checked on a physical device or simulator/emulator:** This spike ran against verbatim
  `@expo/ui@58.2.0` contracts and mock React host elements in Node (zero native runtime execution).
  Real Yoga ↔ `UIHostingController`/`ComposeView` sizing feedback loops (`matchContents` / `fitContents`)
  and keyboard/IME behavior would need on-device verification before any production adoption.
- **Re-evaluation trigger for Track A-1 (full-tree lowering):** Revisit only if upstream `@expo/ui`
  adds full Compose accessibility semantics (`heading`, roles, states, hints, live regions), remote
  image loading on SwiftUI, controlled text input parity, and converges its iOS/Android layout
  modifier surface (`maxWidth`, `aspectRatio`, fractional sizing, wrapping, gradients).
- **Next actionable step (Track A-2):** Prototype selective `@expo/ui` backing for high-value native
  controls (`DatePicker`, `Picker`, `BottomSheet`, `Menu`) inside `@hozo/form` / `@hozo/patterns`
  where native iOS/Android affordances justify a `<Host>` boundary without sacrificing Yoga layout or
  accessibility elsewhere on the screen.

# Standalone SwiftUI & Jetpack Glance Widget Codegen Spike (`#2529` Track B)

Measured on `2026-12-22` against `tailwindcss@4.3.3` (`getClassList()`, `23,286` entries) on Hozo
`main`, targeting standalone **Apple SwiftUI** (WidgetKit / Live Activities `.swift`) and **Android
Jetpack Glance 1.1** (AppWidget `.kt`) with zero JavaScript runtime.

## Verdict: **GO for scoped purely declarative widget codegen (opt-in `.swift` / `.kt` emit target)**

Compiling a strictly typed, purely declarative Hozo TSX card (`props -> JSX` without hooks or JS
event handlers) directly from `hozo_ir` into standalone SwiftUI and Jetpack Glance 1.1 works
cleanly and fast (~`1.3 ms` per widget, `0.7x` of React Native `compileNative`):

1. **Direct SwiftUI surpasses `@expo/ui/swift-ui` on the full Tailwind catalog:** Direct `.swift`
   emission covers **`3,993 / 23,286` (`17.1%`)** with `0` silent drops — higher than Track A's
   `@expo/ui/swift-ui` (`3,814` / `16.4%`) because native SwiftUI has direct access to
   `UnevenRoundedRectangle` (`rounded-*`: `150 / 150`), `LinearGradient` stop positions,
   `Spacer(minLength: 0)` for `justify-between`, `.monospacedDigit()`, and
   `.accessibilityAddTraits(.isHeader)` without waiting on JS bridge wrappers.
2. **One Hozo TSX source compiles 4 ways without a runtime:** `src/status-widget.tsx` compiles with
   zero diagnostics to Web HTML/CSS, React Native `StyleSheet`, standalone SwiftUI (`.swift` with
   `Codable, Hashable, Sendable` data structs, `@Environment(\.colorScheme)`, `ForEach`,
   `ProgressView`, `Link`), and standalone Jetpack Glance 1.1 (`.kt` with `data class`,
   `DayNightColorProvider`, `forEachIndexed`, `LinearProgressIndicator`, `actionStartActivity`),
   using only allowed Glance 1.1 imports.
3. **Jetpack Glance 1.1 is severely bounded by Android `RemoteViews` (`5.5%` catalog):** Glance 1.1
   covers **`1,270 / 23,286` (`5.5%`)** with `0` silent drops. That low ceiling is a platform
   property of Android AppWidget `RemoteViews`, not a Hozo IR gap: Glance 1.1 has no shadows,
   borders, gradients, opacity, transforms, filters, `min-w`/`max-w`, `aspect-*`, `lineHeight`,
   `letterSpacing`, `FontWeight` outside `{Normal, Medium, Bold}`, or TalkBack `heading()`
   semantics. Every unsupported class emits an explicit diagnostic naming the Glance/RemoteViews
   limit.
4. **Hard declarative boundary holds cleanly:** Attempting to feed interactive React screens (hooks,
   `onPress` handlers, foreign JSX components, arbitrary JS helper calls, remote HTTP(S) images, or
   mutable `let`/`var` bindings) into `compileWidget` is refused explicitly at compile time on both
   targets, preventing a half-broken "JS-to-Swift transpiler" trap.

**Recommended scope:** Support Track B strictly as an opt-in static widget / Live Activity / card
codegen target (useful for iOS WidgetKit, Live Activities, Android App Widgets, and A2UI-style
data-driven static cards), paired with a documented shared-subset contract for cross-platform
widgets and optional SwiftUI-only styling for rich iOS widgets. Do **not** expand Track B into a
general React-to-Swift/Kotlin app transpiler.

## What was built and measured

- **Experimental declarative analyzer & native codegen (Layer 1):**
  - [`crates/hozo_parser/src/widget.rs`](../../crates/hozo_parser/src/widget.rs): strict
    declarative widget contract analyzer (TypeScript interface/type prop extraction into typed
    `WidgetType` schemas, bounded expression subset for `{data.field}`, ternaries, logical guards,
    `.map()`, and explicit compile-time refusal of hooks, imperative mutation, JS calls, and
    untyped props)
  - [`crates/hozo_native/src/widget.rs`](../../crates/hozo_native/src/widget.rs),
    [`crates/hozo_native/src/widget/swiftui.rs`](../../crates/hozo_native/src/widget/swiftui.rs),
    [`crates/hozo_native/src/widget/glance.rs`](../../crates/hozo_native/src/widget/glance.rs):
    standalone SwiftUI and Jetpack Glance 1.1 emitters reusing `hozo_ir` style resolution, theme
    tokens, and accessibility metadata
  - [`crates/hozo_napi/src/widget.rs`](../../crates/hozo_napi/src/widget.rs) + `@internal`
    `compileWidget` export in [`packages/compiler/src/index.ts`](../../packages/compiler/src/index.ts)
  - Real macOS `xcrun swiftc -typecheck -parse-as-library` verification wired into
    [`packages/compiler/src/lower.test.ts`](../../packages/compiler/src/lower.test.ts) (runs
    automatically on `darwin`, including CI's `platform-compat (macos-latest)` job)
- **Measurement harness & 4-target samples (Layer 2):**
  [`examples/widget-codegen-spike/`](../../examples/widget-codegen-spike/README.md) (zero external
  dependencies added to `pnpm-lock.yaml`, keeping `pnpm audit` at 0 high/critical)
  - `src/status-widget.tsx`: realistic multi-field flight status widget compiling cleanly across all
    4 targets (Web, React Native, SwiftUI, Jetpack Glance 1.1)
  - `src/rich-swiftui-widget.tsx`: rich WidgetKit / Live Activity card demonstrating SwiftUI-only
    capabilities (gradients, per-corner `UnevenRoundedRectangle`, shadows, SF Symbols,
    `tabular-nums`, `Heading` `.accessibilityAddTraits(.isHeader)`) alongside explicit Glance
    RemoteViews diagnostics
  - `src/negative-controls.tsx`: compile-time refusal checks for hooks, event handlers, foreign JSX,
    helper calls, remote HTTP(S) images, and mutable `let` statements

## Measured numbers

Commands:
- `pnpm --filter @hozo/example-widget-codegen-spike test`
- `pnpm --filter @hozo/example-widget-codegen-spike measure`

### 1. Full Tailwind v4.3.3 catalog (`getClassList()`, `23,286` entries)

| Metric | Track B SwiftUI (`.swift`) | Track B Glance 1.1 (`.kt`) | Track A `@expo/ui` SwiftUI (`expo-ui-spike.md`) | Track A `@expo/ui` Compose (`expo-ui-spike.md`) | NitroUI v0.7.0 (`nitro-ui-spike.md`) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Total Tailwind catalog entries | `23,286` | `23,286` | `23,286` | `23,286` | `23,286` |
| Standalone covered (single class) | `2,507` (`10.8%`) | `1,270` (`5.5%`) | `2,355` (`10.1%`) | `2,495` (`10.7%`) | `4,589` (`19.7%`) |
| Composed-context covered | `+1,486` | `0` | `+1,459` | `+596` | `+2,069` |
| **Total covered (standalone + composed)** | **`3,993` (`17.1%`)** | **`1,270` (`5.5%`)** | **`3,814` (`16.4%`)** | **`3,091` (`13.3%`)** | **`6,658` (`28.6%`)** |
| Deliberate no-ops | `24` | `23` | `12` | `12` | `8` |
| Explicitly refused (even with context) | `19,269` | `21,993` | `19,460` | `20,183` | `16,620` |
| **Silent drops** | **`0`** | **`0`** | **`0`** | **`0`** | **`0`** |

Top covered Tailwind namespaces:
- **SwiftUI (`.swift`):** `from(308)`, `text(308)`, `to(308)`, `shadow(298)`, `border(295)`,
  `bg(289)`, `decoration(289)`, `via(289)`, `translate(211)`, `max(170)`, `min(166)`, `rounded(150)`
- **Jetpack Glance 1.1 (`.kt`):** `text(307)`, `bg(289)`, `gap(102)`, `inline(49)`, `w(49)`,
  `block(36)`, `h(36)`, `size(36)`, `p(35)`, `pb(35)`, `pe(35)`, `pl(35)`

Top refused Tailwind namespaces:
- **SwiftUI (`.swift`):** `mask(6320)`, `border(3072)` (per-side widths/colors), `inset(1467)`,
  `scroll(1157)`, `ring(594)`, `scrollbar(588)`, `outline(313)`, `divide(308)`, `text(306)`,
  `drop(298)`, `stroke(296)`, `accent(292)`
- **Jetpack Glance 1.1 (`.kt`):** `mask(6320)`, `border(3367)`, `inset(1467)`, `scroll(1157)`,
  `ring(594)`, `scrollbar(588)`, `translate(444)`, `max(314)`, `min(314)`, `outline(313)`,
  `via(313)`, `from(312)`

### 2. Compile latency (`src/status-widget.tsx`, 50 warm iterations avg)

| Backend | Mean per compile | Relative to React Native |
| --- | ---: | ---: |
| `compile` (Web HTML/CSS) | `1.489 ms` | `0.80x` |
| `compileNative` (React Native `StyleSheet`) | `1.863 ms` | `1.00x` |
| `compileExpoUi` (`swift-ui`) | `0.758 ms` | `0.41x` |
| `compileExpoUi` (`jetpack-compose`) | `0.800 ms` | `0.43x` |
| `compileWidget` (`swiftui`, `.swift`) | **`1.355 ms`** | **`0.73x`** |
| `compileWidget` (`glance`, `.kt`) | **`1.278 ms`** | **`0.69x`** |

### 3. Platform asymmetry: SwiftUI WidgetKit vs Jetpack Glance 1.1 (`RemoteViews`)

| Capability | SwiftUI (`.swift`) | Jetpack Glance 1.1 (`.kt`) | Authoring implication |
| --- | --- | --- | --- |
| Corner radii (`rounded-*`) | **`150 / 150`** (`RoundedRectangle` + `UnevenRoundedRectangle`) | Uniform only (`cornerRadius(dp)`, Android 12+ S / SDK 31) | Shared widgets use uniform `rounded-*` |
| Background gradients (`bg-linear-to-*` + `from`/`via`/`to`) | **`905` covered** (`LinearGradient(stops:)`) | Refused (RemoteViews has no gradient modifier; needs XML drawable) | Rich gradients are SwiftUI-only or solid-color fallback |
| Shadows & borders (`shadow-*`, `border-*`) | **`298` shadow + `295` uniform border** (`.shadow()`, `.overlay { ...stroke(...) }`) | Refused (no shadow or stroke border modifier in Glance 1.1) | Shared cards rely on background tint contrast + padding |
| Dark mode (`dark:*`) | `@Environment(\.colorScheme)` (`colorScheme == .dark ? ... : ...`) | Native `DayNightColorProvider(day = ..., night = ...)` | Works natively on both targets with zero JS runtime |
| Gap & `justify-between` | `VStack`/`HStack(spacing:)` + `Spacer(minLength: 0)` | Inserted `Spacer(GlanceModifier.width/height(dp))` + `GlanceModifier.defaultWeight()` | Works cleanly on both targets |
| Typography (`text-*`, `font-*`, `leading-*`, `tracking-*`, `tabular-nums`) | Full font scale, 9 weights, `lineSpacing`, `tracking`, `.monospacedDigit()`, `textCase`, `underline(color:)` | Font size, `{Normal, Medium, Bold}` only, italic, underline/strikethrough, `maxLines`, `textAlign` | Shared cards stick to `font-normal`/`font-medium`/`font-bold` |
| Sizing (`w-*`/`h-*`, `min-*`/`max-*`, `aspect-*`) | Points + `full` + `min`/`max` + `aspectRatio` | Points + `fillMaxWidth`/`fillMaxHeight`/`fillMaxSize` only | Shared cards use fixed `dp` or `w-full`/`h-full` |
| Deep-link navigation (`<Link href={...}>`) | `Link(destination: url) { ... }` | `GlanceModifier.clickable(actionStartActivity(Intent(ACTION_VIEW, Uri.parse(...))))` | Works cleanly on both targets |
| Progress indicator (`<Progress value max />`) | `ProgressView(value: Double(...), total: Double(...))` | `LinearProgressIndicator(progress = ...)` | Works cleanly on both targets |
| Local images (`<Image src="sf:..." / "drawable:..." />`) | `Image(systemName: ...)` / `Image("...")` (`sf:`/`asset:` only) | `Image(provider = ImageProvider(R.drawable.<name>))` (`drawable:` only) | Remote `https://` URLs refused on both (widgets cannot synchronously fetch HTTP) |
| Accessibility | `.accessibilityLabel`, `.accessibilityValue`, `.accessibilityHint`, `.accessibilityHidden`, `.accessibilityElement(children: .combine)`, `.accessibilityAddTraits(.isHeader)` | `semantics { contentDescription = ... }` only (**warning emitted for `<Heading>` because Glance 1.1 lacks TalkBack `heading()`**) | Shared widgets keep `accessibilityLabel`; `<Heading>` warns on Glance |

## Strict declarative contract verification

In [`examples/widget-codegen-spike/src/negative-controls.tsx`](../../examples/widget-codegen-spike/src/negative-controls.tsx)
and [`scripts/check-widgets.test.mjs`](../../examples/widget-codegen-spike/scripts/check-widgets.test.mjs),
every non-declarative construct is verified to emit an explicit `NOT_WIRED_ON_NATIVE` error on both
`swiftui` and `glance`:

- React hooks (`useState`, `useEffect`) → refused with hook name
- Interactive JSX/handlers (`<Pressable>`, `onPress`) → refused as unsupported interactive primitive / event handler
- Foreign JSX components (`<CustomBadge />`) → refused as foreign component
- Arbitrary JS helper function calls (`formatLabel(...)`) → refused as arbitrary JS function call
- Remote HTTP(S) images (`src="https://..."`) → refused as remote HTTP(S) widget image
- Mutable local statements (`let total = ...`) → refused as mutable `let`/`var` statement
- Untyped widget props (covered in Rust parser unit tests) → refused with required TypeScript type diagnostic

## Not checked & next steps

- **Kotlin / Gradle Glance compilation:** Generated `.kt` files were checked locally for balanced
  delimiters, strict Glance 1.1 import allowlist conformance (`ALLOWED_GLANCE_IMPORTS`), and
  structural invariants, but not yet compiled through `kotlinc` against AndroidX Glance 1.1 Maven
  artifacts. Adding a Gradle/Kotlin compile smoke job would be the first prerequisite before
  promoting `compileWidget` out of `@internal`.
- **SwiftUI compilation (`swiftc -typecheck`):** Automated `xcrun swiftc -typecheck -parse-as-library`
  checks live in both `packages/compiler/src/lower.test.ts` and
  `examples/widget-codegen-spike/scripts/check-widgets.test.mjs` (plus optional bulk sampling in
  `measure-catalog.mjs`). Local Windows measurement runs report `swiftc checked: 0`; macOS CI
  (`platform-compat (macos-latest)`) executes the real Apple Swift typechecker against the generated
  `.swift` widgets.
- **Physical widget extension host (WidgetKit `TimelineProvider` / `GlanceAppWidget`):** This spike
  proves pure view + data-struct emission. Promoting Track B into a public CLI command (e.g.
  `hozo emit-widget`) would add thin opt-in scaffold wrappers (`WidgetConfiguration` /
  `GlanceAppWidget` receiver) and keep the core view emitter purely declarative.

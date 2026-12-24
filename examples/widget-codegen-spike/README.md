# Widget Codegen Spike (`#2529` Track B)

Standalone measurement harness for purely declarative `hozo_ir` code generation
targeting **Apple SwiftUI (WidgetKit / Live Activities)** and **Android Jetpack
Glance 1.1 (App Widgets)** without any JavaScript runtime.

## Commands

```sh
pnpm --filter @hozo/example-widget-codegen-spike test
pnpm --filter @hozo/example-widget-codegen-spike measure

# Emit SwiftUI WidgetKit & Jetpack Glance 1.1 files via the `hozo widget` CLI:
node ../../packages/cli/src/cli.mjs widget src/themed-card-widget.tsx \
  --css src/theme.css --package dev.hozo.widgets --scaffold --out ./generated

# Emit all three Jetpack Glance 1.1 compile-check fixtures and compile with Gradle:
node scripts/emit-check-fixtures.mjs --glance-out glance-compile-check/generated
gradle -p glance-compile-check compileDebugKotlin --no-daemon
```

## What is verified

1. **Four-target compilation (`src/status-widget.tsx`, `src/themed-card-widget.tsx`)**:
   one typed Hozo TSX widget card lowers cleanly to Web HTML/CSS, React Native,
   standalone `.swift` (SwiftUI), and standalone `.kt` (Jetpack Glance 1.1) with
   zero diagnostics — including automatic dark-mode branching from `@theme`
   `--dark` token twins (`src/theme.css`).
2. **WidgetKit-rich showcase vs Glance RemoteViews boundary (`src/rich-swiftui-widget.tsx`)**:
   gradients, per-corner `UnevenRoundedRectangle`, shadows, SF Symbols,
   `tabular-nums`, and `Heading` `.accessibilityAddTraits(.isHeader)` lower
   cleanly to SwiftUI while Glance explicitly diagnoses every RemoteViews gap.
3. **Real native compiler gates (`.github/workflows/widget-codegen.yml`)**:
   - **Android Jetpack Glance 1.1.1 (`glance-compile-check/`)**: emits
     `FlightStatusWidget.kt` (`--families small,medium,large` -> `SizeMode.Responsive`),
     `ThemedStatusWidget.kt`, `GlanceFeaturesWidget.kt`, and `TaskToggleWidget.kt`
     (`ActionCallback` + `actionRunCallback` + `actionParametersOf`) with `--scaffold`
     `GlanceAppWidget` + `GlanceAppWidgetReceiver` wrappers and `R.drawable.ic_hozo_status`
     via `hozo widget` and compiles them with Kotlin 2.0 + Compose Compiler against
     `androidx.glance:glance-appwidget:1.1.1`.
   - **Apple SwiftUI + WidgetKit + AppIntents + ActivityKit (`swiftui-widgetkit`)**:
     type-checks view-only, multi-family `StaticConfiguration`, `AppIntentConfiguration`
     (including cross-platform accessory family guards), interactive `Button(intent:)`
     (`AppIntent`), and `ActivityKit` Live Activity / `DynamicIsland` `.swift` files on **both**
     macOS (`xcrun swiftc -typecheck -parse-as-library`) and Apple's iOS Simulator SDK
     (`xcrun --sdk iphonesimulator swiftc -typecheck`).
4. **Strict declarative negative controls (`src/negative-controls.tsx`)**:
   React hooks (`useState`/`useEffect`), JS event handlers (`onPress`), foreign
   JSX components, arbitrary JS helper calls, remote HTTP images, mutable `let`
   statements, and untyped props are refused explicitly on both targets.
5. **Full Tailwind v4.3.3 catalog measurement (`scripts/measure-catalog.mjs`)**:
   probes all 23,286 unfiltered Tailwind classes across both `swiftui` and
   `glance` with `silent === 0` and benchmarks compile latency against Web, RN,
   and `@expo/ui`.

See [`docs/measurements/widget-codegen-spike.md`](../../docs/measurements/widget-codegen-spike.md)
for the recorded measurement report and verdict.

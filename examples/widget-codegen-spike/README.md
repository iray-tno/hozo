# Widget Codegen Spike (`#2529` Track B)

Standalone measurement harness for purely declarative `hozo_ir` code generation
targeting **Apple SwiftUI (WidgetKit / Live Activities)** and **Android Jetpack
Glance 1.1 (App Widgets)** without any JavaScript runtime.

## Commands

```sh
pnpm --filter @hozo/example-widget-codegen-spike test
pnpm --filter @hozo/example-widget-codegen-spike measure
```

## What is verified

1. **Four-target compilation (`src/status-widget.tsx`)**: one typed Hozo TSX
   widget card lowers cleanly to Web HTML/CSS, React Native, standalone `.swift`
   (SwiftUI), and standalone `.kt` (Jetpack Glance 1.1) with zero diagnostics.
2. **WidgetKit-rich showcase vs Glance RemoteViews boundary (`src/rich-swiftui-widget.tsx`)**:
   gradients, per-corner `UnevenRoundedRectangle`, shadows, SF Symbols,
   `tabular-nums`, and `Heading` `.accessibilityAddTraits(.isHeader)` lower
   cleanly to SwiftUI while Glance explicitly diagnoses every RemoteViews gap.
3. **Strict declarative negative controls (`src/negative-controls.tsx`)**:
   React hooks (`useState`/`useEffect`), JS event handlers (`onPress`), foreign
   JSX components, arbitrary JS helper calls, remote HTTP images, mutable `let`
   statements, and untyped props are refused explicitly on both targets.
4. **Full Tailwind v4.3.3 catalog measurement (`scripts/measure-catalog.mjs`)**:
   probes all 23,286 unfiltered Tailwind classes across both `swiftui` and
   `glance` with `silent === 0` and benchmarks compile latency against Web, RN,
   and `@expo/ui`.

See [`docs/measurements/widget-codegen-spike.md`](../../docs/measurements/widget-codegen-spike.md)
for the recorded measurement report and verdict.

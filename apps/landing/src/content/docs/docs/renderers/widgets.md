---
title: "Widgets (SwiftUI & Jetpack Glance)"
description: "Compile strictly declarative Hozo TSX components into standalone Apple SwiftUI (WidgetKit, AppIntents, Live Activities) and Android Jetpack Glance 1.1 source files with no JavaScript runtime."
sidebar:
  order: 2
---

OS home-screen widgets, Lock Screen accessories, and iOS Live Activities run inside lightweight system extensions without a JavaScript runtime. Hozo compiles a strictly declarative TSX component (`props -> JSX`, with typed props and no hooks or JS event handlers) directly from `hozo_ir` into standalone **Apple SwiftUI** (`.swift`) and **Android Jetpack Glance 1.1** (`.kt`) source files, while the same file still compiles for the Web and React Native.

## Write a declarative widget

Use `@hozo/core` primitives and TypeScript prop types. Props lower to `public struct <Name>Data: Codable, Hashable, Sendable` in Swift and `data class <Name>Data(...)` in Kotlin.

```tsx title="src/FlightStatusWidget.tsx"
import { Link, Progress, Section, Separator, Text, View } from '@hozo/core'

export interface FlightStatusProps {
  flight: string
  destination: string
  delayed: boolean
  progress: number
  note?: string
}

export function FlightStatusWidget({
  flight,
  destination,
  delayed,
  progress,
  note,
}: FlightStatusProps) {
  const status = delayed ? 'Delayed' : 'On Time'
  return (
    <Section
      className="flex-col gap-3 p-4 rounded-2xl bg-hozo-surface"
      accessibilityLabel={`Flight ${flight} to ${destination}`}
    >
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-bold text-hozo-text">{flight}</Text>
        <Text
          className={
            delayed ? 'text-xs font-medium text-red-600' : 'text-xs font-medium text-emerald-600'
          }
        >
          {status}
        </Text>
      </View>
      <Text className="text-sm text-hozo-text-muted">{`To ${destination}`}</Text>
      <Progress value={progress} max={100} className="w-full" />
      {note && <Text className="text-xs text-amber-600 dark:text-amber-400">{note}</Text>}
      <Separator />
      <Link href="hozo://flight/details" className="text-xs font-bold text-hozo-accent">
        Open boarding pass
      </Link>
    </Section>
  )
}
```

## Emit `.swift` and `.kt` with `hozo widget`

Run the CLI to generate both targets, or write them into your native widget extension directories and verify drift in CI with `--check`:

```sh
# Emit SwiftUI (.swift) and Jetpack Glance 1.1 (.kt) with host wrappers
npx @hozo/cli widget src/FlightStatusWidget.tsx \
  --css src/theme.css \
  --package com.example.widgets \
  --scaffold \
  --families small,medium,large \
  --out ./generated/widgets

# Fail CI if committed generated files are missing or stale
npx @hozo/cli widget src/FlightStatusWidget.tsx \
  --css src/theme.css \
  --package com.example.widgets \
  --scaffold \
  --families small,medium,large \
  --out ./generated/widgets \
  --check
```

| Option | What it controls |
| --- | --- |
| `--target <swiftui\|glance\|both>` | Emit SwiftUI, Jetpack Glance 1.1, or both (default: `both`). |
| `--out <dir>` | Write `<Component>.swift` / `<Component>.kt` files instead of printing to stdout. |
| `--check` | Compare `--out` against current output and exit `1` if any file is missing or stale. |
| `--package <name>` | Kotlin `package` header for Glance output (default: `com.hozo.widgets`). |
| `--scaffold` | Append opt-in host wrappers alongside the pure view (`StaticConfiguration` / `GlanceAppWidget`). |
| `--scaffold-kind <kind>` | Host wrapper shape: `widget` (default), `app-intent` (SwiftUI), or `live-activity` (iOS SwiftUI). Implies `--scaffold`. |
| `--families <list>` | Comma-separated size families: `small`, `medium`, `large`, `extraLarge`, `accessoryCircular`, `accessoryRectangular`, `accessoryInline`. Requires `--scaffold` or `--scaffold-kind`. |
| `--css <file>` | Project stylesheet to read Tailwind `@theme` tokens (including `--dark` twins) from. |
| `--format <text\|json>` | Human-readable report or structured JSON report (same shape as `hozo_widget` in MCP). |
| `--fail-on <none\|warning\|error>` | Exit `1` on diagnostics at or above this level (default: `error`). |

## Host wrappers: WidgetKit, AppIntents, Live Activities, and Glance

By default, `hozo widget` emits only the pure view (`public struct <Name>: View` / `@Composable fun <Name>`), so you can embed it in your own extension. Opting into a host scaffold adds a ready-to-compile wrapper:

- **`--scaffold` (`widget`, SwiftUI + Glance)**: emits `#if canImport(WidgetKit)` `TimelineEntry`, `TimelineProvider`, and `StaticConfiguration` `Widget` in Swift, and `GlanceAppWidget` + `GlanceAppWidgetReceiver` in Kotlin. With `--families`, SwiftUI adds `.supportedFamilies(...)` (guarding iOS-only Lock Screen accessories with `#if os(iOS) || os(watchOS)`) and Glance maps home-screen sizes (`small`, `medium`, `large`, `extraLarge`) to `override val sizeMode: SizeMode = SizeMode.Responsive(setOf(DpSize(...)))`. Lock Screen accessory families warn explicitly on Glance.
- **`--scaffold-kind app-intent` (SwiftUI only)**: emits `#if canImport(WidgetKit) && canImport(AppIntents)` `@available(iOS 17.0, macOS 14.0, *)` `WidgetConfigurationIntent`, `AppIntentTimelineProvider`, and `AppIntentConfiguration` with `.containerBackground(Color.clear, for: .widget)`.
- **`--scaffold-kind live-activity` (iOS SwiftUI only)**: emits `#if canImport(ActivityKit) && canImport(WidgetKit) && os(iOS)` `@available(iOS 16.1, *)` `ActivityAttributes` (`ContentState: Codable, Hashable, Sendable`) and `ActivityConfiguration` with `DynamicIsland` (`DynamicIslandExpandedRegion(.bottom)`, `compactLeading`, `compactTrailing`, `minimal`).

```sh
# Configurable iOS 17+ / macOS 14+ WidgetKit host with Lock Screen accessory support
npx @hozo/cli widget src/FlightStatusWidget.tsx \
  --target swiftui --scaffold-kind app-intent --families small,medium,accessoryRectangular

# iOS 16.1+ Live Activity and Dynamic Island host
npx @hozo/cli widget src/BatteryLiveWidget.tsx \
  --target swiftui --scaffold-kind live-activity
```

Passing `app-intent` or `live-activity` with `--target glance` emits an explicit error rather than silently generating an incompatible Android host.

## Dark mode from `@theme` tokens

`hozo widget` reads your project's Tailwind `@theme` stylesheet statically (see [Theming](../../guides/theming/)). Paired `--color-<token>` and `--color-<token>--dark` semantic tokens — such as `@hozo/ui/theme.css`'s `bg-hozo-surface` and `text-hozo-text` — lower automatically without repeating `dark:` on every element:

- **SwiftUI**: injects `@Environment(\.colorScheme) private var colorScheme` and switches light/dark colors natively.
- **Jetpack Glance 1.1**: emits `androidx.glance.color.ColorProvider(day = ..., night = ...)` (aliased as `DayNightColorProvider`).

Explicit `dark:*` utilities still take precedence over the paired token's dark value.

## Interactive widget actions (`Button(intent:)` & `ActionCallback`)

Standalone widgets cannot execute JavaScript `onPress` closures, so Hozo models native widget buttons declaratively with `@hozo/core`'s `<Button>` and `data-widget-action`:

```tsx
<Button
  data-widget-action="ToggleTask"
  data-widget-task-id={taskId}
  data-widget-completed={!done}
  data-widget-step={step + 1}
  disabled={locked}
  className="px-3 py-1 rounded-md bg-hozo-accent text-xs font-bold text-hozo-on-accent"
>
  {done ? 'Reopen' : 'Complete'}
</Button>
```

- **SwiftUI (iOS 17+ / macOS 14+)**: emits a typed `public struct ToggleTaskIntent: AppIntent` (or `LiveActivityIntent` on iOS when scaffolding `live-activity`) with `@Parameter` fields for every `data-widget-*` scalar payload, and lowers `<Button>` to `Button(intent: ToggleTaskIntent(...))` guarded by `#if canImport(AppIntents)` and `if #available(iOS 17.0, macOS 14.0, *)`.
- **Android Jetpack Glance 1.1**: emits `open class ToggleTaskActionCallback : ActionCallback` with typed `ActionParameters.Key<String | Double | Boolean>` constants in its `companion object`, and attaches `.clickable(actionRunCallback<ToggleTaskActionCallback>(actionParametersOf(...)))`.
- **Typed scalar contract**: every `data-widget-*` parameter must infer to a non-null `string`, `number`, or `boolean` (optional props require an explicit fallback such as `note ?? ''`). `<Button href="...">` lowers as a deep link, while `<Button onPress={...}>` and bare `<Button>` without `data-widget-action` or `href` are refused explicitly.

## Strict declarative contract

Widget codegen is intentionally **not** a general React-to-Swift/Kotlin transpiler. Anything that requires a JavaScript runtime is refused with an explicit compile-time diagnostic (`0` silent drops):

- React hooks (`useState`, `useEffect`, etc.)
- JS event handlers (`onPress`, `onClick`, responders) and `<Pressable>` — use `<Link href="myapp://...">` for deep links and `<Button data-widget-action="...">` for native actions
- Foreign JSX components outside `@hozo/core` primitives
- Arbitrary JS helper function calls and mutable `let`/`var` bindings
- Remote `http://` / `https://` image URLs (widgets cannot synchronously fetch HTTP) — use `sf:<symbol>` / `asset:<name>` on SwiftUI and `drawable:<name>` on Glance
- Untyped props or JSX prop spreads (`{...rest}`)

## SwiftUI vs Jetpack Glance 1.1 (`RemoteViews`)

Jetpack Glance 1.1 runs on top of Android `RemoteViews`, which supports a much smaller visual subset than SwiftUI. Every unsupported utility emits a diagnostic naming the Glance/RemoteViews limit:

| Capability | SwiftUI (`.swift`) | Jetpack Glance 1.1 (`.kt`) |
| --- | --- | --- |
| Corner radii (`rounded-*`) | Uniform and per-corner (`UnevenRoundedRectangle`) | Uniform `cornerRadius(dp)` (Android 12+ / SDK 31) |
| Gradients, shadows, borders | `LinearGradient`, `.shadow(...)`, `.overlay { ...stroke(...) }` | Refused explicitly (no Glance 1.1 modifier) |
| Typography | Full scale, 9 weights, `leading-*`, `tracking-*`, `tabular-nums` | Size, `{Normal, Medium, Bold}`, italic, underline/strikethrough, `maxLines`, align |
| Sizing | Points, `full`, `min-*`/`max-*`, `aspect-*` | Points, `fillMaxWidth`, `fillMaxHeight`, `fillMaxSize` |
| Deep links, actions & progress | `Link(destination:)`, `Button(intent:)` (`AppIntent`), `ProgressView(value:total:)` | `actionStartActivity(...)`, `actionRunCallback<ActionCallback>(...)`, `LinearProgressIndicator` |
| Accessibility | Labels, values, hints, `.accessibilityAddTraits(.isHeader)` | `semantics { contentDescription = ... }` (`<Heading>` warns: Glance 1.1 has no TalkBack `heading()`) |

For cross-platform widgets shared across iOS and Android, stick to uniform `rounded-*`, solid/themed background contrast, `font-normal`/`font-medium`/`font-bold`, and fixed sizes or `w-full`/`h-full` — or use [`ios:` / `android:` / `native:` / `web:`](../../guides/platforms/) platform variants in the same file. Standalone widget codegen resolves platform variants statically at compile time (including `not-*` and stacked `ios:dark:*` / `android:dark:*`), so `ios:shadow-md ios:border ios:bg-linear-to-r ios:from-indigo-600 ios:to-sky-500 android:bg-indigo-600 web:cursor-pointer` emits rich SwiftUI styling on iOS and solid Glance styling on Android with zero cross-platform diagnostics. For iOS-only widgets or Live Activities, target `--target swiftui` directly.

## Programmatic API and MCP tool

Call `compileWidget` directly from `@hozo/compiler` with a project theme:

```ts
import { createCompiler } from '@hozo/compiler'
import { loadStaticProjectTheme } from '@hozo/tailwind'

const loaded = await loadStaticProjectTheme(process.cwd(), 'src/theme.css')
const compiler = createCompiler(
  loaded.theme.status === 'resolved' ? { ...loaded.theme.value, preflight: false } : undefined,
)

const [swift] = compiler.compileWidget(source, {
  target: 'swiftui',
  scaffoldKind: 'live-activity',
})
```

Coding agents connected through [`hozo mcp`](../../guides/diagnostics/#mcp-server-for-coding-agents) can call the read-only `hozo_widget` tool with the same options (`target`, `packageName`, `scaffold`, `scaffoldKind`, `families`, `css`) to inspect generated Swift/Kotlin and diagnostics without writing files.

## What CI checks (and what still needs a device)

Every change to widget codegen runs [`.github/workflows/widget-codegen.yml`](https://github.com/iray-tno/hozo/blob/main/.github/workflows/widget-codegen.yml) against [`examples/widget-codegen-spike`](https://github.com/iray-tno/hozo/tree/main/examples/widget-codegen-spike):

- **Apple SwiftUI, WidgetKit, AppIntents, and ActivityKit**: type-checks generated `.swift` fixtures with `xcrun swiftc -typecheck -parse-as-library` on **both** the macOS SDK and Apple's iOS Simulator SDK (`iphonesimulator`, iOS 17 target).
- **Android Jetpack Glance 1.1.1**: compiles generated `.kt` fixtures (including `SizeMode.Responsive`, `DayNightColorProvider`, `GlanceAppWidget`, and `R.drawable.*`) with Kotlin 2.0 + Compose Compiler via `gradle compileDebugKotlin` against `androidx.glance:glance-appwidget:1.1.1`.

Real home-screen sizing, Dynamic Island transitions, and Android launcher `AppWidgetHost` RemoteViews inflation still require testing inside your host app extension on a simulator or physical device. Full Tailwind catalog numbers and compile latency are recorded in [the widget codegen measurement](https://github.com/iray-tno/hozo/blob/main/docs/measurements/widget-codegen-spike.md).

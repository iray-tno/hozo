---
title: "ウィジェット（SwiftUI と Jetpack Glance）"
description: "宣言的な TSX から SwiftUI と Jetpack Glance のウィジェットを生成し、テーマやネイティブアクションを設定します。"
sidebar:
  order: 2
---

ホーム画面のウィジェット、ロック画面のアクセサリ、iOS のライブアクティビティは、JavaScript ランタイムを持たない軽量なシステム拡張で動作します。Hozo は宣言的な TSX コンポーネント（型付きの props から JSX を返し、フックや JS イベントハンドラーを使わないもの）を `hozo_ir` から直接、単独で使える **Apple SwiftUI**（`.swift`）と **Android Jetpack Glance 1.1**（`.kt`）のソースファイルにコンパイルします。同じファイルを Web と React Native 向けにもコンパイルできます。

## 宣言的なウィジェットを書く

`@hozo/core` のプリミティブを使い、props の型を TypeScript で定義します。props は Swift では `public struct <Name>Data: Codable, Hashable, Sendable`、Kotlin では `data class <Name>Data(...)` に変換されます。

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

## `hozo widget` で `.swift` と `.kt` を生成する

CLI で両方のターゲットを生成できます。ネイティブのウィジェット拡張のディレクトリに出力しておけば、CI で `--check` を使って差分を検出できます。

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

| オプション | 説明 |
| --- | --- |
| `--target <swiftui\|glance\|both>` | SwiftUI、Jetpack Glance 1.1、または両方を出力します（既定値は `both`）。 |
| `--out <dir>` | 標準出力の代わりに `<Component>.swift` と `<Component>.kt` に書き込みます。 |
| `--check` | `--out` の内容を最新の生成結果と比較し、ファイルの欠落や差分があれば終了コード `1` を返します。 |
| `--package <name>` | Glance 出力の Kotlin `package` 宣言を指定します（既定値は `com.hozo.widgets`）。 |
| `--scaffold` | ビューにホスト用のラッパー（`StaticConfiguration` / `GlanceAppWidget`）を追加します。 |
| `--scaffold-kind <kind>` | `widget`（既定値）、`app-intent`（SwiftUI）、`live-activity`（iOS の SwiftUI）のいずれかを指定します。`--scaffold` も有効になります。 |
| `--families <list>` | `small`、`medium`、`large`、`extraLarge`、`accessoryCircular`、`accessoryRectangular`、`accessoryInline` からサイズをカンマ区切りで指定します。`--scaffold` または `--scaffold-kind` が必要です。 |
| `--css <file>` | Tailwind の `@theme` トークン（対になる `--dark` も含む）を読み込むスタイルシートを指定します。 |
| `--format <text\|json>` | レポートを読みやすいテキストか構造化 JSON（MCP の `hozo_widget` と同形式）で出力します。 |
| `--fail-on <none\|warning\|error>` | 指定したレベル以上の診断があれば終了コード `1` を返します（既定値は `error`）。 |

## WidgetKit、AppIntents、ライブアクティビティ、Glance のホスト用ラッパー

既定では `hozo widget` はビュー（`public struct <Name>: View` / `@Composable fun <Name>`）だけを生成します。自作の拡張に組み込むことも、次のオプションでコンパイル可能なラッパーを追加することもできます。

- **`--scaffold`（`widget`、SwiftUI と Glance）** は Swift で `#if canImport(WidgetKit)` の下に `TimelineEntry`、`TimelineProvider`、`StaticConfiguration` を使う `Widget` を生成し、Kotlin で `GlanceAppWidget` と `GlanceAppWidgetReceiver` を生成します。`--families` を指定すると SwiftUI では `.supportedFamilies(...)` が加わり、ロック画面のアクセサリは `#if os(iOS) || os(watchOS)` で囲まれます。Glance ではホーム画面のサイズ（`small`、`medium`、`large`、`extraLarge`）を `override val sizeMode: SizeMode = SizeMode.Responsive(setOf(DpSize(...)))` に変換します。ロック画面用のサイズを指定すると Glance では警告が出ます。
- **`--scaffold-kind app-intent`（SwiftUI のみ）** は `#if canImport(WidgetKit) && canImport(AppIntents)` と `@available(iOS 17.0, macOS 14.0, *)` の下に `WidgetConfigurationIntent`、`AppIntentTimelineProvider`、`.containerBackground(Color.clear, for: .widget)` を使う `AppIntentConfiguration` を生成します。
- **`--scaffold-kind live-activity`（iOS の SwiftUI のみ）** は `#if canImport(ActivityKit) && canImport(WidgetKit) && os(iOS)` と `@available(iOS 16.1, *)` の下に `ActivityAttributes`（`ContentState: Codable, Hashable, Sendable`）と `DynamicIsland` を使う `ActivityConfiguration` を生成します。`DynamicIslandExpandedRegion(.bottom)`、`compactLeading`、`compactTrailing`、`minimal` が含まれます。

```sh
# Configurable iOS 17+ / macOS 14+ WidgetKit host with Lock Screen accessory support
npx @hozo/cli widget src/FlightStatusWidget.tsx \
  --target swiftui --scaffold-kind app-intent --families small,medium,accessoryRectangular

# iOS 16.1+ Live Activity and Dynamic Island host
npx @hozo/cli widget src/BatteryLiveWidget.tsx \
  --target swiftui --scaffold-kind live-activity
```

`--target glance` と `app-intent` または `live-activity` を組み合わせると、Android 用のホストは生成されずエラーになります。

## `@theme` トークンでダークモードに対応する

`hozo widget` はプロジェクトの Tailwind `@theme` スタイルシートを静的に読み込みます（[テーマ設定](../../guides/theming/)を参照）。`@hozo/ui/theme.css` の `bg-hozo-surface` や `text-hozo-text` のように、`--color-<token>` と `--color-<token>--dark` が対になっていれば、各要素に `dark:` を書かずに自動で変換できます。

- **SwiftUI** では `@Environment(\.colorScheme) private var colorScheme` を挿入し、ライト用とダーク用の色をネイティブで切り替えます。
- **Jetpack Glance 1.1** では `androidx.glance.color.ColorProvider(day = ..., night = ...)`（別名 `DayNightColorProvider`）を生成します。

`dark:*` を明示した場合は、トークンのダーク用の値よりも優先されます。

## ウィジェットの操作（`Button(intent:)` と `ActionCallback`）

単独で動くウィジェットは JavaScript の `onPress` クロージャを実行できません。そこで Hozo では `@hozo/core` の `<Button>` と `data-widget-action` でネイティブのボタンを宣言します。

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

- **SwiftUI（iOS 17 以降 / macOS 14 以降）** では `public struct ToggleTaskIntent: AppIntent`（iOS の `live-activity` では `LiveActivityIntent`）を生成し、各 `data-widget-*` のスカラー値に対応する `@Parameter` フィールドを設けます。`<Button>` は `#if canImport(AppIntents)` と `if #available(iOS 17.0, macOS 14.0, *)` で囲んだ `Button(intent: ToggleTaskIntent(...))` に変換します。
- **Android Jetpack Glance 1.1** では `open class ToggleTaskActionCallback : ActionCallback` を生成し、`companion object` に型付きの `ActionParameters.Key<String | Double | Boolean>` 定数を定義します。ボタンには `.clickable(actionRunCallback<ToggleTaskActionCallback>(actionParametersOf(...)))` を付けます。
- **スカラー値の型制約** として、各 `data-widget-*` パラメーターは null を含まない `string`、`number`、`boolean` のいずれかに推論できる必要があります。省略可能な props には `note ?? ''` のように既定値を明示してください。`<Button href="...">` はディープリンクに変換されます。`<Button onPress={...}>` や、`data-widget-action` も `href` もない `<Button>` はエラーになります。

## 宣言的な記述に関する制約

ウィジェットのコード生成は React 全般を Swift や Kotlin に変換する用途には使えません。JavaScript ランタイムを必要とする次の記述は、すべてコンパイル時に診断されます。

- React フック（`useState`、`useEffect` など）
- JS イベントハンドラー（`onPress`、`onClick`、レスポンダー）と `<Pressable>`。ディープリンクには `<Link href="myapp://...">`、ネイティブアクションには `<Button data-widget-action="...">` を使います。
- `@hozo/core` のプリミティブ以外の JSX コンポーネント
- 任意の JS ヘルパー関数の呼び出しと、変更可能な `let` / `var` 束縛
- `http://` / `https://` の画像 URL。ウィジェットは同期 HTTP 通信ができないため、SwiftUI では `sf:<symbol>` / `asset:<name>`、Glance では `drawable:<name>` を使います。
- 型のない props や JSX の props のスプレッド（`{...rest}`）

## SwiftUI と Jetpack Glance 1.1（`RemoteViews`）の違い

Jetpack Glance 1.1 は Android の `RemoteViews` 上で動作するため、SwiftUI に比べて使える視覚表現が限られます。未対応のユーティリティごとに、Glance や RemoteViews のどの制約に該当するかが診断に表示されます。

| 機能 | SwiftUI（`.swift`） | Jetpack Glance 1.1（`.kt`） |
| --- | --- | --- |
| 角丸（`rounded-*`） | 一律または角ごと（`UnevenRoundedRectangle`） | 一律の `cornerRadius(dp)`（Android 12 以降 / SDK 31） |
| グラデーション、影、枠線 | `LinearGradient`、`.shadow(...)`、`.overlay { ...stroke(...) }` | エラー（Glance 1.1 に対応する修飾子なし） |
| 文字組み | 全サイズ、9 段階の太さ、`leading-*`、`tracking-*`、`tabular-nums` | サイズ、`{Normal, Medium, Bold}`、斜体、下線、取り消し線、`maxLines`、配置 |
| サイズ指定 | ポイント、`full`、`min-*` / `max-*`、`aspect-*` | ポイント、`fillMaxWidth`、`fillMaxHeight`、`fillMaxSize` |
| ディープリンク、アクション、進捗 | `Link(destination:)`、`Button(intent:)`（`AppIntent`）、`ProgressView(value:total:)` | `actionStartActivity(...)`、`actionRunCallback<ActionCallback>(...)`、`LinearProgressIndicator` |
| アクセシビリティ | ラベル、値、ヒント、`.accessibilityAddTraits(.isHeader)` | `semantics { contentDescription = ... }`（Glance 1.1 は TalkBack の `heading()` に未対応のため `<Heading>` で警告） |

iOS と Android で共有する場合は、一律の `rounded-*`、コントラストを確保した単色またはテーマの背景、`font-normal` / `font-medium` / `font-bold`、固定サイズまたは `w-full` / `h-full` を使うと両方で動作します。同じファイルで [`ios:` / `android:` / `native:` / `web:`](../../guides/platforms/) を使い分けることもできます。ウィジェットのコード生成では `not-*` や `ios:dark:*` / `android:dark:*` のような組み合わせもコンパイル時に静的に解決します。たとえば `ios:shadow-md ios:border ios:bg-linear-to-r ios:from-indigo-600 ios:to-sky-500 android:bg-indigo-600 web:cursor-pointer` は iOS では影やグラデーション付き、Android では単色になり、プラットフォーム間の差による診断は出ません。iOS 専用のウィジェットやライブアクティビティでは `--target swiftui` を指定してください。

## プログラムから使う API と MCP ツール

`@hozo/compiler` の `compileWidget` にプロジェクトのテーマを渡して直接呼び出せます。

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

[`hozo mcp`](../../guides/diagnostics/#コーディングエージェント向けの-mcp-サーバー) に接続したコーディングエージェントは、読み取り専用の `hozo_widget` ツールに同じオプション（`target`、`packageName`、`scaffold`、`scaffoldKind`、`families`、`css`）を渡せます。ファイルを書き込まずに Swift / Kotlin の生成結果と診断を確認できます。

## CI と実機での確認項目

ウィジェットのコード生成に変更があるたびに、[`.github/workflows/widget-codegen.yml`](https://github.com/iray-tno/hozo/blob/main/.github/workflows/widget-codegen.yml) が [`examples/widget-codegen-spike`](https://github.com/iray-tno/hozo/tree/main/examples/widget-codegen-spike) を使って次の検証を行います。

- **Apple SwiftUI、WidgetKit、AppIntents、ActivityKit** では macOS SDK と iOS Simulator SDK（`iphonesimulator`、iOS 17 対象）の両方で `xcrun swiftc -typecheck -parse-as-library` を実行し、生成した `.swift` の型をチェックします。
- **Android Jetpack Glance 1.1.1** では Kotlin 2.0 と Compose Compiler、`androidx.glance:glance-appwidget:1.1.1` を使い、`gradle compileDebugKotlin` で生成した `.kt`（`SizeMode.Responsive`、`DayNightColorProvider`、`GlanceAppWidget`、`R.drawable.*` を含む）をコンパイルします。

実際のホーム画面でのサイズ、Dynamic Island の遷移、Android ランチャーの `AppWidgetHost` が RemoteViews からビューを構築する処理は、シミュレーターや実機でホストアプリの拡張に組み込んで確認してください。Tailwind の全カタログの集計とコンパイル時間は[ウィジェットのコード生成の計測結果](https://github.com/iray-tno/hozo/blob/main/docs/measurements/widget-codegen-spike.md)に掲載しています。

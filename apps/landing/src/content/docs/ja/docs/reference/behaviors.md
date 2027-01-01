---
title: "操作と国際化 (@hozo/behaviors)"
description: "フォーカス管理、ポータル、浮動パネルの配置、読み上げ、翻訳を支えるスタイルに依存しない機能を紹介します。"
sidebar:
  order: 4
---

`@hozo/behaviors` は Hozo のランタイムの最下層にあり、他のパッケージに依存しません。`@hozo/patterns`、`@hozo/form`、アプリ独自のウィジェットで使える、見た目に依存しないアクセシビリティと国際化の基本機能を提供します。

```tsx
import {
  DismissableLayer,
  FloatingPositioner,
  FocusScope,
  Portal,
  useHoverTrigger,
} from '@hozo/behaviors'
```

## フォーカスとキーボード操作

- **`FocusScope`** は Tab の移動範囲を内部に限定し（`trapFocus`）、最初にフォーカスする要素を決めます（`initialFocusIndex`）。アンマウント時には開いた要素にフォーカスを戻します。初期位置をビルド時に特定できる場合はコンパイラが直接最適化します。
- **`RovingFocusGroup` と `useRovingItem`** は WAI-ARIA のロービング `tabIndex` を管理します。現在の項目を `0`、兄弟要素を `-1` に設定し、ツールバー、メニュー、タブリスト、ラジオグループ、ツリーで矢印キーによる水平・垂直移動や端から反対側への移動を可能にします。
- **`useTypeahead`** は入力した文字列で始まる項目に移動します。ループ防止と入力をリセットするタイマーを備えています。

## レイヤー、ポータル、浮動パネルの配置

- **`Portal`、`PortalHost`、`PortalProvider`** はオーバーレイを Web では `document.body` または指定のコンテナに、React Native ではルートのポータルホストに描画します。モーダル表示では兄弟要素の `inert` 状態も調整します。
- **`DismissableLayer`** は Escape や外側の押下による終了操作を重なり順に処理します。ダイアログ内のメニューを閉じてもダイアログは開いたままです。
- **`FloatingPositioner` と `useFloatingPosition`** は外部依存なしで基準要素に対する位置を計算し、重なりやはみ出しを検出します。`top`、`bottom-start` など 12 通りの配置、自動反転、表示領域内への移動、矢印位置の制限、`matchAnchorWidth`、`referenceHidden` の追跡に対応します。

## ホバー操作と安全領域

- **`useHoverTrigger`** はポインターのホバー、キーボードフォーカス、Escape による終了、タッチの長押しをまとめて扱います。
- **`TooltipGroupProvider` と `useTooltipGroup`** はツールチップを開くまでの待ち時間を管理します。最初の `openDelay` は既定で 700ms です。隣の要素に移る場合、`skipDelayDuration`（既定で 300ms）が経過するまでは待ち時間 `0ms` で開きます。
- **`computeSafePolygon` と `isPointInPolygon`** はトリガーと浮動パネルの間に多角形の安全領域を設け、レイキャストで内外を判定します。操作可能なポップオーバーやホバーカードへ斜めにカーソルを動かしても途中で閉じません。

## 読み上げ、動きの軽減、国際化

- **`LiveRegion` と `useAnnounce`** は通知をキューに入れ、読み上げの切れ目を待つか、すぐに割り込むかを指定できます。Web では `aria-live`、React Native では `AccessibilityInfo.announceForAccessibility` を使います。
- **`useReducedMotion`** は OS で動きを減らす設定が有効かを返します。Web では `(prefers-reduced-motion: reduce)`、React Native では `AccessibilityInfo.isReduceMotionEnabled()` と `reduceMotionChanged` を使います。SSR 中と環境から応答があるまでは `true` を返し、`ThreeCanvas` の `onFrame` ループや `Canvas` の描画など、JavaScript のアニメーションが開始直後に止まるのを防ぎます。`@hozo/core` からもインポートできます。
- **`HozoI18nProvider`** はメッセージカタログを同梱せずに、アプリのロケール、書字方向（`dir="ltr" | "rtl"`）、翻訳関数を Hozo のウィジェットに接続します（[設計判断 008](https://github.com/iray-tno/hozo/blob/main/docs/decisions/008-i18n-is-a-connection.md)）。`Drawer` の `side="start"` など論理方向の指定は、まずこのプロバイダーの `dir` を参照します。指定がなければ Web では文書の書字方向、React Native では `I18nManager.isRTL` を使います。

### Hozo の組み込みラベルを翻訳する

カレンダーの移動ボタン、選択ダイアログ、残り文字数などの組み込み文言は、まずコンポーネントのラベル用プロパティ、次にプロバイダーの `translate(key, params, fallback)`、最後に Hozo が値を埋め込んだ英語の既定文の順で決まります。

`translate` を呼ぶ前に `fallback` に値が入るため、翻訳キーがなくてもライブラリごとのプレースホルダーの書式に左右されません。外部依存のないアダプターを `@hozo/behaviors` と `@hozo/core` のどちらからでもインポートできます。

```tsx
import {
  fromI18next,
  fromReactIntl,
  HozoI18nProvider,
  hozoMessages,
  toI18nextMessages,
} from '@hozo/core'

// i18next: seed English defaults with `toI18nextMessages()` (`{name}` -> `{{name}}`)
i18next.addResourceBundle('en', 'translation', toI18nextMessages())
<HozoI18nProvider value={fromI18next(i18next)}>{children}</HozoI18nProvider>

// react-intl: `hozoMessages` already uses ICU single-brace placeholders (`{name}`)
// and `fromReactIntl` escapes `{`, `}`, `#`, and `'` in pre-interpolated fallbacks.
<HozoI18nProvider value={fromReactIntl(intl)}>{children}</HozoI18nProvider>
```

`hozoMessages` は全コンポーネントの英語の文言を含むため、カタログを初期化する場所でインポートします。`DataGrid` などの大きなコンポーネントは自身の文言を個別に読み込むので、使わないアプリにその文言は含まれません。自作コンポーネントから特定の文言を取得する場合は、`useHozoMessage(hozoDataGridMessages)('hozo.dataGrid.undo')` のように対象のメッセージを渡します。

## Native での押下とフォーカスの状態

`@hozo/behaviors/pressable-interaction` が公開する `usePressableInteraction` は、React Native でコンパイル済みのプリミティブとランタイムのパターンが共有します。`{ pressed, hovered, focused, focusVisible }` を追跡し、イベント引数が不要なハンドラーを返します。ハンドラーは呼び出し側のコールバックを組み合わせ、追加のラッパービューなしで Native の操作状態に応じたスタイルのコールバックと `Animated` のトランジション処理に状態を渡します。

## ネイティブコントロールの選択的な利用（`HozoNativeControlsProvider`）

`@hozo/behaviors` の `.` と `./native` は `HozoNativeControlsProvider`、`useHozoNativeControls`、`mergeHozoNativeControls` を公開しています。React Native アプリでは、Hozo のコアパッケージにネイティブ依存や `require()` を追加せずに、`@expo/ui` の SwiftUI や Jetpack Compose 用アダプターなどを必要な箇所だけに組み込めます（[設計判断 006](https://github.com/iray-tno/hozo/blob/main/docs/decisions/006-shipping-native-code.md)）。

- **共通のラッパー**でアプリの共有部分を一度だけ囲みます。Web ではこのプロバイダーを無視し、引き続き意味に合った HTML と ARIA を出力します。
- **React Native の 6 つのスロット**は `switch`、`slider`、`datePicker`、`bottomSheet`、`menu`、`nativeSelect` です。未登録のスロットでは Hozo 標準のアクセシブルな React Native コントロールを使います。SwiftUI の縦型スライダーや独自の `renderDay` を使うカレンダーなど、OS で忠実に再現できない指定に対してレンダラーが `null` または `undefined` を返した場合も同様です。
- **適用範囲と優先順位**については、入れ子のプロバイダーは既定で省略されたスロットを継承します（`inherit={true}`）。`{ slider: null }` でその配下のスライダーだけを Hozo 標準に戻せます。`controls={null}` なら継承したレンダラーをすべて無効にします。`NativeSelect` では明示した `NativeSelectProvider` のプレゼンターが常に `nativeSelect` より優先されます。

```tsx
import { HozoNativeControlsProvider } from '@hozo/behaviors'

export function App({ children }: { children: React.ReactNode }) {
  return (
    <HozoNativeControlsProvider
      controls={{
        switch: renderNativeSwitch,
        slider: (props) => (props.orientation === 'vertical' ? null : renderNativeSlider(props)),
        datePicker: (props) => (props.hasCustomDayRenderer ? null : renderNativeDatePicker(props)),
      }}
    >
      {children}
    </HozoNativeControlsProvider>
  )
}
```

境界をまたぐ回数、iOS と Android の動作の違い、標準実装に戻る条件については、`@expo/ui` を選択的に使った[計測レポート](https://github.com/iray-tno/hozo/blob/main/docs/measurements/expo-ui-controls-spike.md)と参考アダプター（`examples/expo-ui-controls-spike/`）を参照してください。

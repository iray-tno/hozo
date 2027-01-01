---
title: "パターンとフォーム (@hozo/patterns, @hozo/form)"
description: "@hozo/ui を支えるスタイルなしの WAI-ARIA ウィジェット、暦日を扱うカレンダー、フォームの基本機能を紹介します。"
sidebar:
  order: 3
---

[`@hozo/ui`](../../components/) は Hozo のウィジェットにテーマと外観を与えます。その下の **`@hozo/patterns`** と **`@hozo/form`** は CSS を含まず、状態遷移、WAI-ARIA のロール、キー操作、React Native のアクセシビリティを受け持ちます。

スタイル付きのコンポーネントを使うなら [`@hozo/ui`](../../components/) が便利です。自分でクラスを指定するなら、`@hozo/patterns` を再エクスポートする `@hozo/core` と `@hozo/form` からインポートします。

## `@hozo/patterns` の一覧

次のウィジェットが状態を管理します。

| 分類 | ウィジェット | 主な動作 |
| --- | --- | --- |
| 選択と切り替え | `Checkbox`, `Switch`, `RadioGroup`, `Chip`, `Listbox`, `Combobox` | `Checkbox` は `<button role="checkbox">` を使い、サーバーでも `aria-checked="mixed"` を出力できます。`Switch` はオンとオフのみです。`Chip` は切り替え部分（`aria-pressed:*`）と任意の削除ボタン（`removeClassName`）を分けています。 |
| オーバーレイとシート | `Dialog`, `Popover`, `BottomSheet`, `Drawer`, `Tooltip`, `CommandPalette` | `Popover` は既定では非モーダルで、フォーカスが外れると閉じます。`BottomSheet` と `Drawer` はモーダルで、ロック数を管理する `useScrollLock` とフリックや停止位置の計算（`sheet-rules.ts`）を共有します。`Drawer` は論理方向 `side="start" \| "end"` に対応します。 |
| 移動と開閉 | `Tabs`, `Accordion`, `Menu`, `Toolbar`, `Tree`, `Pagination`, `Stepper` | `Tabs`、`Toolbar`、`Tree` は Tab で全体に入り矢印キーで移動します。`Accordion` は各見出しに Tab でも矢印キーでも移動できます。`Pagination` は `aria-current="page"`、`Stepper` は `aria-current="step"` を使います。 |
| リスト | `SortableList`、`SortableHandle` | アプリ側で順序を制御します。`{ key, from, to }` を通知し、次に描画された順に行が移動します。移動はハンドルからだけ開始できます。ドラッグのほか、Web では Space と矢印キー、Native では読み上げの上・下・先頭・末尾への移動操作が使えます。[並べ替え可能なリスト](../../guides/reorderable-lists/)を参照してください。 |
| コンテンツとレイアウト | `Alert`, `ToastProvider`、`ToastViewport`, `CodeBlock`, `Splitter`、`ResizablePane`, `WindowedTable` | `Alert` は環境ごとの読み上げに合わせて緊急度を指定します（`assertive` は `role="alert"`、`polite` は `role="status"`）。`ToastProvider` は `useToast().show()` の通知を順に表示し、ホバー中、フォーカス中、ページ非表示中は時間を止めます。Native では読み上げ中の操作付き通知も対象です。`ToastViewport` はフォーカスを奪わず、常設のライブリージョンで通知します。`WindowedTable` は Web で表全体を表示し、Native では表示付近の行だけを描画します。Native の `CodeBlock` も `maxHeight` 付きの長いコードで同様に動作します。`Splitter` はキーやドラッグで動かせる WAI-ARIA のウィンドウ分割バーです。 |
| 入力と選択 | `Slider`, `OtpInput`, `ColorPicker`, `Avatar` | `Slider` は Web のポインターキャプチャと Native の `PanResponder`、`increment`、`decrement` でドラッグと刻み幅の純粋な計算処理（`slider-rules.ts`）を共有します。`OtpInput` は実際の `<input>` 1 つと仮想カーソルを使います。 |

### React Native でのスタイル指定と各部の状態

`node_modules` 内の公開パッケージは、ソースで配布されない限りアプリのビルドではコンパイルされません。そのためパターンはホスト要素（Web では `<button>` や `<div>`、React Native では `Pressable` や `View`）を直接記述し、各部に `panelClassName`、`optionClassName`、`swatchClassName`、`removeClassName` などのクラス指定を受け取ります。

登録済みのスロットに固定または動的なクラス文字列を渡すと、コンパイラとランタイムは**実際に状態を持つ部分**にそのクラスを結び付けます。

- **`Chip`** の `removeClassName` は、チップの選択状態とは独立した削除ボタン自身のホバー、フォーカス、無効状態を参照します。
- **`ColorPicker`** の `swatchClassName` と `selectedSwatchClassName` は各プリセットのラジオボタンの `aria-checked:*` と `disabled:*` を参照します。
- **`CommandPalette`** の `itemClassName` と `activeItemClassName` は `aria-selected:*` と `aria-disabled:*` を参照します。DOM のフォーカスは検索欄に残ります（`aria-activedescendant`）。
- **`OtpInput`** の `inputClassName` が `focus:*`、`focus-visible:*`、`disabled:*`、`read-only:*` を扱います。装飾用のセル（`cellClassName`、`activeCellClassName`、`filledCellClassName`）は Tab の移動先を増やさず、入力欄のフォーカスも引き継ぎません。
- **装飾用の印（`Checkbox`、`Switch`、`RadioGroup`）** には `indicator={({ checked, disabled }) => ({ className, markClassName })}` を渡せます。`@hozo/ui` や独自テーマがパターンの状態に基づいてチェックマークやスイッチのつまみを描けます。

## `@hozo/form` の一覧

`Tabs` や `Dialog` しか使わないアプリに暦の計算処理や任意のネイティブピッカーを含めずに済むよう、`@hozo/form` は独立したパッケージになっています。

| コンポーネントと関数 | 用途 |
| --- | --- |
| `Calendar`, `DatePicker`, `DateRangePicker`, `DateTimePicker` | 暦日（`CalendarDate: { year, month, day }`、`month` は 1～12）の月間グリッドです。UTC の整数演算で夏時間や時差による日付の重複や欠落を防ぎます。 |
| `TimePicker`, `timeOptions` | `CalendarTime: { hour, minute, second? }` を扱うスピンボタン（`TimePicker`）と `Listbox` 用の時間枠の生成関数（`timeOptions`）です。描画用プロパティで `DateTimePicker` に組み込めます。 |
| `firstDayOfWeek`, `monthGrid`, `moveFocus`, `dateBounds`, `timeBoundsOn` | 日時を計算する純粋関数です。ロケール別の週の開始曜日は固定の表を使い、Hermes にない `Intl.Locale.prototype.getWeekInfo` に依存しません。 |
| `FileDropzone`, `sortFiles` | ボタンを基本としドラッグ＆ドロップも使えるファイル選択欄です。MIME、拡張子、サイズ、個数の検証を共有し、読み上げの切れ目に結果を通知します。Native では `pickFiles` と `expo-document-picker` を接続できます。 |
| `TextArea` | 自動で伸びる複数行入力（`minRows`、`maxRows`）です。内容と余白の高さの計算（`text-area-rules.ts`）を共有し、しきい値を越えたときに残り文字数を通知します（`announceRemaining`）。 |
| `Form`, `useFormSubmit` | `aria-invalid` の欄があると送信を止めて最初の無効な欄にフォーカスを移します（`firstInvalid`、`shouldSubmit`）。Native ではソフトウェアキーボードも閉じます。 |
| `NativeSelect`, `NativeSelectProvider` | Web では閉じた `<select>` にスタイルを適用します。独自の `presenter`、iOS の `ActionSheetIOS`、Android の読み上げ対応モーダルリストに選択を委ねられます。 |

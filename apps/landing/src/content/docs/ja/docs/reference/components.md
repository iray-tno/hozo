---
title: "コンポーネントのプロパティとトークン"
description: "@hozo/ui の各コンポーネント、レイアウト用プリミティブ、スタイル指定用のスロット、テーマトークンの API 仕様です。"
sidebar:
  order: 2
---

ソースから抽出した `@hozo/ui` のコンポーネント 83 種類、`@hozo/core` のレイアウト用プリミティブ 16 種類、補助型 47 種類、用途別のカラートークン 33 種類を掲載しています。

機械可読な仕様は `packages/ui/spec.json`（`@hozo/ui/spec.json`）です。個別に調べるには `hozo spec <Component>` または `hozo spec tokens` を使います。

## `@hozo/ui` の一覧

| コンポーネント | インポート元 | 必須プロパティ | 追加スロット | 概要 |
| --- | --- | --- | --- | --- |
| `Accordion` | `@hozo/ui` | `items` | — | 開閉できるセクション |
| `Alert` | `@hozo/ui` | — | — | 読み上げの有無を選べる通知 |
| `AlertDialog` | `@hozo/ui` | `title`, `description`, `confirmLabel` | — | 安全な選択肢にフォーカスを置いて回答を求めるダイアログ |
| `AudioWaveform` | `@hozo/ui` | `peaks`, `durationMs` | — | 事前計算したピーク値で音声波形を表示し、再生位置の変更、範囲選択、時刻付きマーカーに対応 |
| `Avatar` | `@hozo/ui` | — | `fallbackClassName`, `imageClassName`, `statusClassName` | 在席状態を示すドット付きの写真やイニシャル |
| `Badge` | `@hozo/ui` | — | — | 短いステータスや件数を表示するバッジ |
| `BottomSheet` | `@hozo/ui` | — | — | 画面下端からドラッグできるモーダルパネル |
| `Breadcrumb` | `@hozo/ui` | `current` | `linkClassName` | 上位ページへのリンクと現在のページを示すパンくずリスト |
| `Button` | `@hozo/ui` | — | — | 4 種類の配色と 2 種類のサイズから選べるボタン |
| `Calendar` | `@hozo/ui` | — | — | 日付や期間を選択できる月間カレンダー |
| `Card` | `@hozo/ui` | — | — | 情報をまとめる、影付きまたは平らなカード |
| `Carousel` | `@hozo/ui` | `accessibilityLabel` | `controlClassName`, `controlsClassName`, `currentPickerItemClassName`, `pickerClassName`, `pickerItemClassName`, `positionClassName`, `slideClassName` | 前後ボタンやスワイプで 1 枚ずつ切り替えるスライド |
| `Checkbox` | `@hozo/ui` | — | — | 一部だけ選択された状態も表せるチェックボックス |
| `CheckboxGroup` | `@hozo/ui` | `label`, `options` | — | 1 つの質問に対する複数のチェックボックスと全選択用のチェックボックス |
| `Chip` | `@hozo/ui` | — | `removeClassName` | オンとオフを切り替えるフィルターや、削除できる項目 |
| `CodeBlock` | `@hozo/ui` | `lines` | `captionClassName`, `copyClassName`, `delClassName`, `gutterClassName`, `insClassName`, `lineClassName`, `markClassName` | 構文の色分け、行の追加と削除の表示、コピーに対応したコード欄 |
| `CodeClipboardProvider` | `@hozo/ui` | `value`, `children` | — | React Native で `CodeBlock` にコピー先のクリップボードを提供 |
| `CodeDiff` | `@hozo/ui` | — | — | 変更前後の行番号と折りたたみ機能を備え、統合表示と左右比較を切り替えられる差分ビュー |
| `ColorPicker` | `@hozo/ui` | `accessibilityLabel` | `eyeDropperClassName`, `inputClassName`, `selectedSwatchClassName`, `sliderClassName`, `swatchClassName`, `thumbClassName` | 色見本、3 本のスライダー、16 進数で色を選ぶツール |
| `Combobox` | `@hozo/ui` | `options` | — | 入力に合わせて候補を絞り込むテキスト欄 |
| `CommandPalette` | `@hozo/ui` | `commands` | `activeItemClassName`, `detailClassName`, `emptyClassName`, `groupHeadingClassName`, `inputClassName`, `itemClassName`, `listClassName`, `panelClassName`, `shortcutClassName` | モーダル内で検索できるコマンド一覧 |
| `ContextMenu` | `@hozo/ui` | `items` | — | 右クリック、Shift+F10、長押しで開くメニュー |
| `DataGrid` | `@hozo/ui` | `columns` | — | 型付きセル、入力検証、元に戻す・やり直す操作、TSV のコピーと貼り付けに対応した編集可能な表 |
| `DatePicker` | `@hozo/ui` | — | — | カレンダーを開いて日付を選ぶボタン |
| `DateRangePicker` | `@hozo/ui` | — | — | カレンダーを開いて開始日と終了日を選ぶボタン |
| `DateTimePicker` | `@hozo/ui` | — | — | カレンダーと時計で日時を選ぶボタン |
| `Dialog` | `@hozo/ui` | — | — | パネルと背景の幕を表示するモーダルダイアログ |
| `Drawer` | `@hozo/ui` | — | — | 画面の端に表示するモーダルパネル |
| `ErrorBoundary` | `@hozo/ui` | — | — | 子要素の描画中に例外が発生した場合に代替表示に切り替えるコンポーネント |
| `ErrorFallback` | `@hozo/ui` | — | — | `ErrorBoundary` のメッセージと再試行ボタンを単独で表示 |
| `Field` | `@hozo/ui` | `children`, `label` | `descriptionClassName`, `errorClassName`, `labelClassName` | ラベル、説明、エラーを内部の操作要素に関連付けるコンポーネント |
| `FileDropzone` | `@hozo/ui` | `accessibilityLabel` | `activeClassName` | ファイルをドロップするか、押してファイル選択画面を開く領域 |
| `Form` | `@hozo/ui` | — | — | 送信処理を一元化するフォーム |
| `GanttChart` | `@hozo/ui` | `tasks` | — | 作業を日・週・月の目盛りに並べ、担当者の稼働日に応じた長さのバーで示すガントチャート |
| `ImageAnnotator` | `@hozo/ui` | `src`, `alt` | — | 画像の相対座標に置いたピンや矩形と、読み上げ可能な注釈一覧を同期するツール |
| `Input` | `@hozo/ui` | — | — | ラベル、説明、エラーを Field で関連付けるテキスト入力欄 |
| `InputGroup` | `@hozo/ui` | `children` | — | 枠内に単位、アイコン、ボタンを置ける入力欄 |
| `InputGroupEnd` | `@hozo/ui` | `children` | — | `InputGroup` の入力欄の後に置く要素 |
| `InputGroupStart` | `@hozo/ui` | `children` | — | `InputGroup` の入力欄の前に置く要素 |
| `Listbox` | `@hozo/ui` | `options` | — | 単一選択と複数選択に対応したリスト |
| `Markdown` | `@hozo/ui/markdown` | `children` | — | エージェントの回答など実行時に届く Markdown を Web と React Native で表示するコンポーネント |
| `Menu` | `@hozo/ui` | `items`, `trigger` | — | ボタンを押すと開くコマンド一覧 |
| `NativeSelect` | `@hozo/ui` | `options` | — | 閉じたときの外観を変更できるプラットフォーム標準の選択欄 |
| `NumberInput` | `@hozo/ui` | `accessibilityLabel` | — | 値を増減するボタン付きの数値入力欄 |
| `OtpInput` | `@hozo/ui` | `accessibilityLabel` | `activeCellClassName`, `cellClassName`, `filledCellClassName`, `inputClassName` | ワンタイムコードや暗証番号を桁ごとに区切って表示する単一の入力欄 |
| `Pagination` | `@hozo/ui` | `pageCount` | `currentItemClassName`, `disabledItemClassName`, `ellipsisClassName`, `itemClassName` | 前後のページとページ番号で移動するナビゲーション |
| `PasswordInput` | `@hozo/ui` | — | — | 入力内容を表示するボタン付きのパスワード欄 |
| `Popover` | `@hozo/ui` | `trigger` | — | 開いたボタンを基準に配置するパネル |
| `Progress` | `@hozo/ui` | — | — | 進捗や処理中であることを示すバー |
| `RadioGroup` | `@hozo/ui` | `options` | — | 複数の候補から 1 つを選ぶラジオボタンのグループ |
| `ResizablePane` | `@hozo/ui` | `side`, `label`, `children`, `min`, `max` | `handleClassName`, `paneClassName` | ドラッグ、キーボード、スクリーンリーダーで幅や高さを調整できるペイン |
| `ResourceScheduler` | `@hozo/ui` | `resources`, `bookings` | — | 予約の重なりを分けて表示し、競合の絞り込みや空き時間の選択ができるスケジューラー |
| `SearchInput` | `@hozo/ui` | — | — | 入力を消去するボタン付きの検索欄 |
| `SegmentedControl` | `@hozo/ui` | `options` | — | 選択肢を帯状に並べたラジオボタンのグループ |
| `Select` | `@hozo/ui` | `options` | — | ページのスタイルに合わせた一覧を開き、1 項目を選ぶコントロール |
| `Separator` | `@hozo/ui` | — | — | グループを縦または横に区切る 1px の線 |
| `Skeleton` | `@hozo/ui` | — | — | 読み込み中にコンテンツの形を示すプレースホルダー |
| `Slider` | `@hozo/ui` | — | — | つまみの大きさが 24px のスライダー |
| `Spinner` | `@hozo/ui` | — | — | 完了時刻が分からない処理で表示する回転リング |
| `Splitter` | `@hozo/ui` | `label`, `controls`, `min`, `max` | — | `ResizablePane` と併用する仕切り |
| `Stack` | `@hozo/ui` | — | — | 4 段階の間隔を指定して子要素を縦か横に並べるコンテナ |
| `Stepper` | `@hozo/ui` | `steps`, `activeStep` | `completedIndicatorClassName`, `completedStepClassName`, `currentIndicatorClassName`, `currentStepClassName`, `descriptionClassName`, `errorIndicatorClassName`, `errorStepClassName`, `indicatorClassName`, `stepClassName` | 複数の手順のうち、どこまで進んだかを示す表示 |
| `Switch` | `@hozo/ui` | — | — | オンとオフを切り替えるスイッチ |
| `Table` | `@hozo/ui` | — | — | キャプション、見出しセル、行の区切り線を持つ小さな表 |
| `TableBody` | `@hozo/ui` | — | — | `Table` と併用 |
| `TableCaption` | `@hozo/ui` | — | — | `Table` と併用 |
| `TableCell` | `@hozo/ui` | — | — | `Table` と併用 |
| `TableFooter` | `@hozo/ui` | — | — | `Table` と併用 |
| `TableHead` | `@hozo/ui` | — | — | `Table` と併用 |
| `TableHeader` | `@hozo/ui` | — | — | `Table` と併用 |
| `TableRow` | `@hozo/ui` | — | — | `Table` と併用 |
| `TableSelectCell` | `@hozo/ui` | `label`, `checked`, `onCheckedChange` | — | `Table` と併用 |
| `TableSelectHead` | `@hozo/ui` | `label`, `checked`, `onCheckedChange` | — | `Table` と併用 |
| `TableSortHead` | `@hozo/ui` | `children`, `column`, `sort`, `onSortChange` | — | `Table` と併用 |
| `Tabs` | `@hozo/ui` | `tabs` | — | タブと切り替え先のパネル |
| `TextArea` | `@hozo/ui` | — | — | 入力に応じて高さが変わる複数行のテキスト欄 |
| `TimePicker` | `@hozo/ui` | — | — | 時と分を入力する欄 |
| `Toaster` | `@hozo/ui` | — | — | `useToast()` が送った通知を画面の隅に表示 |
| `ToastProvider` | `@hozo/ui` | — | — | 通知と表示時間を管理するプロバイダー。`useToast()` の上位に配置 |
| `Toolbar` | `@hozo/ui` | `items` | — | Tab キーでひとまとまりとして移動できる操作ボタンの列 |
| `Tooltip` | `@hozo/ui` | `content` | — | ホバー時やフォーカス時に表示する短いラベル |
| `TraceWaterfall` | `@hozo/ui` | `spans` | — | 階層化したスパンのタイムライン。グループの折りたたみ、エラーの絞り込み、読み上げ用リストとの同期に対応 |
| `Tree` | `@hozo/ui` | `nodes` | — | 展開と折りたたみができる階層リスト |
| `WindowedTable` | `@hozo/ui` | `data`, `getRowKey`, `columns`, `maxHeight`, `accessibilityLabel` | — | 数百行のデータを扱え、並べ替えと行選択ができる表 |

## `@hozo/ui` のコンポーネント


### `Accordion`

インポート例　`import { Accordion } from '@hozo/ui'`

開閉できるセクション。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `items` | `readonly AccordionItem[]` | — |  |
| `multiple?` | `boolean` | — |  |
| `defaultExpanded?` | `string \| readonly string[]` | — |  |
| `expanded?` | `string \| readonly string[]` | — |  |
| `onExpandedChange?` | `(expanded: string \| null) => void \| (expanded: string[]) => void` | — |  |
| `accessibilityLabel?` | `string` | — |  |
| `headingLevel?` | `1 \| 2 \| 3 \| 4 \| 5 \| 6` | — | 各見出しのレベル（1～6） |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Alert`

インポート例　`import { Alert } from '@hozo/ui'`

読み上げの有無を選べる通知。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — |  |
| `title?` | `string` | — | 本文の上に表示する出来事の短い説明 |
| `action?` | `AlertAction` | — | 通知に対して実行できる操作 1 つ |
| `onDismiss?` | `() => void` | — | 指定した関数を呼ぶボタンを表示 |
| `tone?` | `"accent" \| "danger" \| "neutral"` | `'neutral'` |  |
| `live?` | `"assertive" \| "polite" \| false` | `false` | 表示時にスクリーンリーダーで通知するか |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`live`

### `AlertDialog`

インポート例　`import { AlertDialog } from '@hozo/ui'`

安全な選択肢にフォーカスを置いて回答を求めるダイアログ。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `title` | `string` | — | 確認する内容 |
| `description` | `string` | — | 確定した場合の結果と取り消しの可否 |
| `confirmLabel` | `string` | — | 確定ボタンの文言 |
| `tone?` | `"accent" \| "danger"` | `'accent'` | 取り消せない操作には `danger` を指定 |
| `open?` | `boolean` | — | 表示中かどうか |
| `cancelLabel?` | `string` | — | 安全な選択肢のボタンの文言 |
| `onConfirm?` | `(() => void) \| (() => Promise<unknown>)` | — | 確定時に呼び出す関数 |
| `onCancel?` | `() => void` | — | 安全な選択肢、Escape、Android の戻る操作で断ったときに呼び出す関数 |
| `children?` | `ReactNode` | — | 説明とボタンの間に表示するエラーなど |
| `restoreFocusTo?` | `RefObject<HTMLElement \| null>` | — | 閉じた後にフォーカスを戻す要素 |

スタイル指定用のスロット　`className`

### `AudioWaveform`

インポート例　`import { AudioWaveform } from '@hozo/ui'`

事前計算したピーク値で音声波形を表示し、再生位置の変更、範囲選択、時刻付きマーカーに対応。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `peaks` | `readonly number[]` | — | `0..1` に正規化した計算済みの振幅ピーク |
| `durationMs` | `number` | — | 録音全体の長さ（ミリ秒） |
| `title?` | `string` | — | ヘッダーに表示する任意の見出し |
| `currentTimeMs?` | `number` | — | 外部で制御する再生位置（ミリ秒） |
| `defaultCurrentTimeMs?` | `number` | `0` | 内部で管理する場合の初期再生位置（ミリ秒） |
| `onSeek?` | `(timeMs: number) => void` | — | 再生位置の変更時に呼び出す関数。ドラッグでは終了時に 1 回 |
| `range?` | `WaveformTimeRange` | — | 外部で制御する選択区間 |
| `defaultRange?` | `WaveformTimeRange` | — | 内部で管理する場合の初期選択区間 |
| `onRangeChange?` | `(range: WaveformTimeRange \| null) => void` | — | 区間の選択時と解除時に呼び出す関数 |
| `markers?` | `readonly WaveformMarker[]` | — | 外部で制御する時刻付きマーカー一覧 |
| `defaultMarkers?` | `readonly WaveformMarker[]` | — | 内部で管理する場合の初期マーカー |
| `onMarkersChange?` | `(markers: WaveformMarker[]) => void` | — | マーカーの追加時と削除時に呼び出す関数 |
| `selectedMarkerId?` | `string` | — | 外部で制御する選択中のマーカー ID |
| `defaultSelectedMarkerId?` | `string` | — | 内部で管理する場合に最初に選択するマーカー ID |
| `onSelectMarker?` | `(marker: WaveformMarker \| null) => void` | — | マーカーの選択時と解除時に呼び出す関数 |
| `maxBars?` | `number` | `40` | 表示する波形の棒の最大数（`1..128`） |
| `seekStepMs?` | `number` | `1000` | 矢印キーと微調整ボタンの移動幅（ミリ秒）。大きく移動する場合は 5 倍 |
| `readOnly?` | `boolean` | `false` | 有効にすると区間編集とマーカー追加・削除の操作を非表示にする |
| `accessibilityLabel?` | `string` | — | 波形領域のアクセシブルネーム |
| `emptyMessage?` | `string` | — | `peaks` が空、または `durationMs <= 0` のときのメッセージ |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Avatar`

インポート例　`import { Avatar } from '@hozo/ui'`

在席状態を示すドット付きの写真やイニシャル。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `size?` | `"lg" \| "md" \| "sm"` | `'md'` |  |
| `src?` | `string` | — | 写真 |
| `name?` | `string` | — | 人物名。アクセシブルネームとイニシャルの生成に使用 |
| `initials?` | `string` | — | `name` から生成した文字を置き換える。`avatarInitials` を参照 |
| `fallback?` | `ReactNode` | — | 写真もイニシャルもない場合の表示 |
| `status?` | `"busy" \| "offline" \| "online"` | — | 名前と一緒に「Ada Lovelace、オンライン」のように読み上げる状態表示の点 |
| `accessibilityLabel?` | `string` | — | 状態を含むアクセシブルネーム全体を上書き |

スタイル指定用のスロット　`className`, `fallbackClassName`, `imageClassName`, `statusClassName`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Badge`

インポート例　`import { Badge } from '@hozo/ui'`

短いステータスや件数を表示するバッジ。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — |  |
| `count?` | `number` | — | `children` の代わりに表示する数値。`accessibilityLabel` を参照 |
| `max?` | `number` | — | この上限を超えると `99+` のように表示 |
| `accessibilityLabel?` | `string` | — | 「未読メッセージ 3 件」など件数の読み上げ文 |
| `tone?` | `"accent" \| "danger" \| "neutral"` | `'neutral'` |  |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `BottomSheet`

インポート例　`import { BottomSheet } from '@hozo/ui'`

画面下端からドラッグできるモーダルパネル。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — | シートのアクセシブルネーム |
| `open?` | `boolean` | — | シートを表示中か |
| `children?` | `ReactNode` | — |  |
| `onClose?` | `() => void` | — | Escape、背景の押下、下へのドラッグで閉じる要求があったときに呼び出す関数 |
| `accessibilityLabelledBy?` | `string` | — | 画面に表示済みの名前を参照するシート内の要素 ID |
| `detents?` | `readonly number[]` | — | シートの表示割合で指定する停止位置 |
| `defaultDetent?` | `number` | — | 開くときの停止位置 |
| `dismissBelow?` | `number` | — | この割合を下回って離すと閉じる |
| `handleAccessibilityLabel?` | `string` | — | 停止位置が複数ありボタンとして動作する場合のドラッグハンドルの名前 |
| `portal?` | `boolean` | — | シートをポータルホストに描画するか |

アクセシビリティ用のプロパティ　`accessibilityLabel`, `accessibilityLabelledBy`

### `Breadcrumb`

インポート例　`import { Breadcrumb } from '@hozo/ui'`

上位ページへのリンクと現在のページを示すパンくずリスト。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `current` | `string` | — | 表示する現在のページ名 |
| `accessibilityLabel?` | `string` | — | 翻訳済みのパンくずナビゲーション名を上書き |
| `ancestors?` | `readonly BreadcrumbAncestor[]` | — | 移動先がそれぞれ異なる親ページを最上位から順に指定 |
| `accessibilityLanguage?` | `string` | — |  |
| `separator?` | `string` | — | 読み上げない装飾用の文字または文字列 |

スタイル指定用のスロット　`className`, `linkClassName`

アクセシビリティ用のプロパティ　`accessibilityLabel`, `accessibilityLanguage`

### `Button`

インポート例　`import { Button } from '@hozo/ui'`

4 種類の配色と 2 種類のサイズから選べるボタン。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `tone?` | `"accent" \| "danger" \| "neutral" \| "quiet"` | `'neutral'` |  |
| `size?` | `"md" \| "sm"` | `'md'` |  |
| `children?` | `ReactNode` | — |  |
| `onPress?` | `() => void` | — |  |
| `disabled?` | `boolean` | — |  |
| `href?` | `string` | — |  |

スタイル指定用のスロット　`className`

### `Calendar`

インポート例　`import { Calendar } from '@hozo/ui'`

日付や期間を選択できる月間カレンダー。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — |  |
| `range?` | `boolean` | — |  |
| `value?` | `CalendarDate \| CalendarRange` | — |  |
| `onChange?` | `(date: CalendarDate) => void \| (range: CalendarRange) => void` | — |  |
| `defaultMonth?` | `CalendarMonth` | — | 最初に表示する月 |
| `month?` | `CalendarMonth` | — | 呼び出し側で制御する表示月 |
| `onMonthChange?` | `(month: CalendarMonth) => void` | — |  |
| `min?` | `CalendarDate` | — |  |
| `max?` | `CalendarDate` | — |  |
| `locale?` | `string` | — | 月、曜日、日付の表示に使う BCP 47 タグ |
| `firstDayOfWeek?` | `0 \| 1 \| 2 \| 3 \| 4 \| 5 \| 6` | — | `locale` に基づく既定値を上書き。規則の `firstDayOfWeek` を参照 |
| `today?` | `CalendarDate` | — | 今日として示す日付 |
| `weeks?` | `number` | — |  |
| `autoFocus?` | `boolean` | — | グリッドのマウント直後に対象日へ DOM フォーカスを移す |
| `previousMonthLabel?` | `string` | — | カタログを持たない Hozo に渡す操作部の文言 |
| `nextMonthLabel?` | `string` | — |  |
| `todayLabel?` | `string` | — | Native 側の `autoFocus` と同様に受け取るだけで使用しない |
| `renderDay?` | `(day: CalendarDay) => ReactNode` | — |  |
| `rangeStartLabel?` | `string` | — | 期間の両端で日付に加えて読み上げる文言 |
| `rangeEndLabel?` | `string` | — |  |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Card`

インポート例　`import { Card } from '@hozo/ui'`

情報をまとめる、影付きまたは平らなカード。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — |  |
| `flat?` | `boolean` | — | 他の面の内側にあり影が汚れに見えるときは平らに表示 |

スタイル指定用のスロット　`className`

### `Carousel`

インポート例　`import { Carousel } from '@hozo/ui'`

前後ボタンやスワイプで 1 枚ずつ切り替えるスライド。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel` | `string` | — | 「おすすめ商品」などスライドの内容。最初に読み上げられ、カルーセルという種別だけでは内容が分からないため必須 |
| `children?` | `ReactNode` | — | 子要素ごとに 1 枚のスライド |
| `index?` | `number` | — | 表示するスライド（0 始まり） |
| `defaultIndex?` | `number` | — |  |
| `onIndexChange?` | `(index: number) => void` | — |  |
| `previousIcon?` | `ReactNode` | — | 前後の移動ボタンの表示。既定は山形の矢印 |
| `nextIcon?` | `ReactNode` | — |  |
| `picker?` | `boolean` | — | 各スライドに直接移動するボタンを末尾に追加。枚数が多い場合に便利 |

スタイル指定用のスロット　`className`, `controlClassName`, `controlsClassName`, `currentPickerItemClassName`, `pickerClassName`, `pickerItemClassName`, `positionClassName`, `slideClassName`

アクセシビリティ用のプロパティ　`accessibilityLabel` (`accessibilityLabel` required)

### `Checkbox`

インポート例　`import { Checkbox } from '@hozo/ui'`

一部だけ選択された状態も表せるチェックボックス。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — | `children` から求めた名前を上書き |
| `children?` | `ReactNode` | — | ラベルとアクセシブルネーム |
| `disabled?` | `boolean` | — |  |
| `accessibilityHint?` | `string` | — | 名前と状態に続けて読み上げる説明 |
| `checked?` | `"mixed" \| boolean` | — |  |
| `defaultChecked?` | `"mixed" \| boolean` | — |  |
| `tabIndex?` | `-1 \| 0` | — | グループ内でフォーカスを管理する場合は `-1` で Tab の移動先から除外 |
| `ref?` | `RefObject<HTMLElement \| null> \| ((instance: HTMLElement \| null) => void \| (() => VoidOrUndefinedOnly))` | — |  |
| `invalid?` | `boolean` | — | 入力内容に誤りがあるか |
| `onCheckedChange?` | `(checked: boolean) => void` | — | 変更後の値を渡して呼び出す関数。`mixed` は渡されない |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`, `accessibilityHint`

### `CheckboxGroup`

インポート例　`import { CheckboxGroup } from '@hozo/ui'`

1 つの質問に対する複数のチェックボックスと全選択用のチェックボックス。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `label` | `string` | — | 確認する内容 |
| `options` | `readonly CheckboxOption<T>[]` | — |  |
| `description?` | `string` | — | 入力規則 |
| `value?` | `readonly T[]` | — |  |
| `defaultValue?` | `readonly T[]` | — |  |
| `onValueChange?` | `(value: T[]) => void` | — | 選択された全項目を選択肢の順に並べたもの |
| `selectAllLabel?` | `string` | — | 全選択と全解除用のチェックボックスをこの名前で追加 |
| `error?` | `string` | — | エラーの内容 |

スタイル指定用のスロット　`className`

### `Chip`

インポート例　`import { Chip } from '@hozo/ui'`

オンとオフを切り替えるフィルターや、削除できる項目。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — | チップのラベル |
| `accessibilityLabel?` | `string` | — | `children` が文字列でない場合や、アイコンや短いラベルだけでは伝わらない場合の名前 |
| `selected?` | `boolean` | — | オンとオフを切り替えるフィルターにする |
| `defaultSelected?` | `boolean` | — |  |
| `onSelectedChange?` | `(selected: boolean) => void` | — |  |
| `onRemove?` | `() => void` | — | ラベルの横に削除ボタンを追加。選択可能なチップは Delete や Backspace でも削除できる |
| `removeLabel?` | `string` | — | 削除ボタン名を上書き。既定は「Remove {label}」 |
| `removeIcon?` | `ReactNode` | — | 削除ボタンの表示。既定は `×` |
| `disabled?` | `boolean` | — |  |

スタイル指定用のスロット　`className`, `removeClassName`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `CodeBlock`

インポート例　`import { CodeBlock } from '@hozo/ui'`

構文の色分け、行の追加と削除の表示、コピーに対応したコード欄。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `lines` | `string \| readonly CodeLine[]` | — |  |
| `ref?` | `((instance: CodeBlockHandle \| null) => void \| (() => VoidOrUndefinedOnly)) \| RefObject<CodeBlockHandle \| null>` | — |  |
| `title?` | `string` | — |  |
| `language?` | `string` | — |  |
| `accessibilityLabel?` | `string` | — |  |
| `lineNumbers?` | `boolean \| { start: number; }` | — |  |
| `wrap?` | `boolean` | — |  |
| `tabSize?` | `number` | — |  |
| `theme?` | `string` | — |  |
| `copy?` | `boolean \| { text: string; }` | — |  |
| `maxHeight?` | `number` | — | コード領域の最大高さ（ピクセル）。超過分は内部でスクロール |
| `windowing?` | `"auto" \| "off" \| "on"` | — | `maxHeight` 指定時に表示範囲付近の行だけをマウントするか |

スタイル指定用のスロット　`className`, `captionClassName`, `copyClassName`, `delClassName`, `gutterClassName`, `insClassName`, `lineClassName`, `markClassName`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `CodeClipboardProvider`

インポート例　`import { CodeClipboardProvider } from '@hozo/ui'`

React Native で `CodeBlock` にコピー先のクリップボードを提供。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `value` | `CodeClipboard` | — |  |
| `children` | `ReactNode` | — |  |

### `CodeDiff`

インポート例　`import { CodeDiff } from '@hozo/ui'`

変更前後の行番号と折りたたみ機能を備え、統合表示と左右比較を切り替えられる差分ビュー。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `patch?` | `string` | — | 統合差分の文字列（Git／GitHub のパッチ形式） |
| `oldText?` | `string` | — | 文字列を直接比較する場合の変更前の内容 |
| `newText?` | `string` | — | 文字列を直接比較する場合の変更後の内容 |
| `hunks?` | `readonly CodeDiffHunk[]` | — | 解析済みの差分ブロック |
| `title?` | `string` | — | 差分のヘッダーに表示するファイルパスまたは見出し |
| `view?` | `"split" \| "unified"` | — | 外部で制御する表示形式（`unified` または `split`） |
| `defaultView?` | `"split" \| "unified"` | `'unified'` | 内部で管理する場合の初期表示形式 |
| `onViewChange?` | `(view: CodeDiffView) => void` | — | `unified` と `split` の切り替え時に呼び出す関数 |
| `collapsible?` | `boolean` | `true` | 個々の差分ブロックの折りたたみを許可 |
| `showLineNumbers?` | `boolean` | `true` | 行番号欄に新旧の行番号を表示 |
| `contextLines?` | `number` | `3` | `oldText` と `newText` の比較で変更箇所の前後に残す行数 |
| `accessibilityLabel?` | `string` | — | 差分領域のアクセシブルネーム |
| `emptyMessage?` | `string` | — | 差分がないときに表示する任意のメッセージ |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `ColorPicker`

インポート例　`import { ColorPicker } from '@hozo/ui'`

色見本、3 本のスライダー、16 進数で色を選ぶツール。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel` | `string` | — | 「テーマの基本色」など操作部全体の名前 |
| `value?` | `string` | — | 16 進数の色 `#rrggbb`。`alpha` 有効時は `#rrggbbaa` |
| `defaultValue?` | `string` | — |  |
| `onChange?` | `(hex: string) => void` | — |  |
| `presets?` | `readonly string[]` | — | 最初に提示する色見本を 16 進数で指定 |
| `alpha?` | `boolean` | — | 不透明度スライダーを追加し、色の表記を 2 桁増やす |
| `showEyeDropper?` | `boolean` | — | 対応ブラウザーでスポイトを使うためのボタン |
| `disabled?` | `boolean` | — |  |

スタイル指定用のスロット　`className`, `eyeDropperClassName`, `inputClassName`, `selectedSwatchClassName`, `sliderClassName`, `swatchClassName`, `thumbClassName`

アクセシビリティ用のプロパティ　`accessibilityLabel` (`accessibilityLabel` required)

### `Combobox`

インポート例　`import { Combobox } from '@hozo/ui'`

入力に合わせて候補を絞り込むテキスト欄。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `options` | `readonly ComboboxOption<T>[]` | — |  |
| `multiple?` | `boolean` | — | 複数選択を許可 |
| `accessibilityLabel?` | `string` | — |  |
| `value?` | `T \| readonly T[]` | — |  |
| `onValueChange?` | `(value: T) => void \| (value: T[]) => void` | — |  |
| `autocomplete?` | `"both" \| "list" \| "none"` | — |  |
| `match?` | `"contains" \| "starts"` | — |  |
| `placeholder?` | `string` | — |  |
| `defaultOpen?` | `boolean` | — | `Menu` や `Popover` と同様にマウント時に一覧を開く。アクティブな項目はなし |
| `aria-invalid?` | `"false" \| "grammar" \| "spelling" \| "true" \| boolean` | — | アプリの入力検証状態を編集欄に適用 |
| `emptyMessage?` | `ReactNode` | — | 一致する項目がない場合の表示。既定は「No results」 |
| `defaultValue?` | `readonly T[]` | — |  |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`, `aria-invalid`

### `CommandPalette`

インポート例　`import { CommandPalette } from '@hozo/ui'`

モーダル内で検索できるコマンド一覧。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `commands` | `readonly Command[]` | — |  |
| `accessibilityLabel?` | `string` | — | ダイアログ名。既定は「Command palette」 |
| `open?` | `boolean` | — |  |
| `portal?` | `boolean` | — | テスト時は false を指定。`Drawer` の `portal` を参照 |
| `placeholder?` | `string` | — |  |
| `onOpenChange?` | `(open: boolean) => void` | — | Escape、外側の押下、コマンド実行で閉じるときに `false` を渡して呼び出す関数 |

スタイル指定用のスロット　`activeItemClassName`, `detailClassName`, `emptyClassName`, `groupHeadingClassName`, `inputClassName`, `itemClassName`, `listClassName`, `panelClassName`, `shortcutClassName`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `ContextMenu`

インポート例　`import { ContextMenu } from '@hozo/ui'`

右クリック、Shift+F10、長押しで開くメニュー。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `items` | `readonly MenuItem[]` | — |  |
| `accessibilityLabel?` | `string` | — | 「請求書 1042 の操作」などのメニュー名 |
| `children?` | `ReactNode` | — | メニューの対象領域 |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `DataGrid`

インポート例　`import { DataGrid } from '@hozo/ui'`

型付きセル、入力検証、元に戻す・やり直す操作、TSV のコピーと貼り付けに対応した編集可能な表。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `columns` | `readonly DataGridColumn<Row>[]` | — | 型、編集可否、選択肢、検証規則を定義する列のスキーマ |
| `rows?` | `readonly Row[]` | — | 外部で制御する行の配列 |
| `defaultRows?` | `readonly Row[]` | — | 内部で管理する場合の初期行 |
| `onRowsChange?` | `(rows: Row[]) => void` | — | 編集、貼り付け、取り消し、やり直しで行が変わるたびに呼び出す関数 |
| `getRowKey?` | `(row: Row, index: number) => string` | — | 行ごとに一意で変化しないキー |
| `title?` | `string` | — | グリッドのツールバーに表示する任意の見出し |
| `readOnly?` | `boolean` | `false` | 編集、取り消し、やり直し、貼り付けを無効化 |
| `accessibilityLabel?` | `string` | — | グリッド領域のアクセシブルネーム |
| `emptyMessage?` | `string` | — | `rows` が空のときのメッセージ |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `DatePicker`

インポート例　`import { DatePicker } from '@hozo/ui'`

カレンダーを開いて日付を選ぶボタン。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — | 表示テキストとは異なる名前をボタンに付ける |
| `value?` | `CalendarDate` | — |  |
| `onChange?` | `(date: CalendarDate) => void` | — |  |
| `defaultMonth?` | `CalendarMonth` | — |  |
| `month?` | `CalendarMonth` | — | 呼び出し側で制御するグリッドの表示月 |
| `onMonthChange?` | `(month: CalendarMonth) => void` | — |  |
| `min?` | `CalendarDate` | — |  |
| `max?` | `CalendarDate` | — |  |
| `locale?` | `string` | — | 月、曜日、日付の表示に使う BCP 47 タグ |
| `firstDayOfWeek?` | `0 \| 1 \| 2 \| 3 \| 4 \| 5 \| 6` | — |  |
| `today?` | `CalendarDate` | — | グリッドで今日として示す日付 |
| `weeks?` | `number` | — |  |
| `previousMonthLabel?` | `string` | — |  |
| `nextMonthLabel?` | `string` | — |  |
| `todayLabel?` | `string` | — | Native で今日を示す語句。`Calendar` を参照 |
| `renderDay?` | `(day: CalendarDay) => ReactNode` | — |  |
| `placeholder?` | `string` | — | 選択前にボタンに表示する文言 |
| `defaultOpen?` | `boolean` | — | マウント時に開く |
| `onOpenChange?` | `(open: boolean) => void` | — |  |
| `disabled?` | `boolean` | — |  |
| `formatValue?` | `(date: CalendarDate, locale?: string) => string` | — | 選択した日付のボタン上の表記 |
| `dialogLabel?` | `string` | — |  |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `DateRangePicker`

インポート例　`import { DateRangePicker } from '@hozo/ui'`

カレンダーを開いて開始日と終了日を選ぶボタン。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — | 表示テキストとは異なる名前をボタンに付ける |
| `value?` | `CalendarRange` | — |  |
| `onChange?` | `(range: CalendarRange) => void` | — |  |
| `defaultMonth?` | `CalendarMonth` | — |  |
| `month?` | `CalendarMonth` | — | 呼び出し側で制御するグリッドの表示月 |
| `onMonthChange?` | `(month: CalendarMonth) => void` | — |  |
| `min?` | `CalendarDate` | — |  |
| `max?` | `CalendarDate` | — |  |
| `locale?` | `string` | — | 月、曜日、日付の表示に使う BCP 47 タグ |
| `firstDayOfWeek?` | `0 \| 1 \| 2 \| 3 \| 4 \| 5 \| 6` | — |  |
| `today?` | `CalendarDate` | — | グリッドで今日として示す日付 |
| `weeks?` | `number` | — |  |
| `previousMonthLabel?` | `string` | — |  |
| `nextMonthLabel?` | `string` | — |  |
| `todayLabel?` | `string` | — | Native で今日を示す語句。`Calendar` を参照 |
| `renderDay?` | `(day: CalendarDay) => ReactNode` | — |  |
| `rangeStartLabel?` | `string` | — | 期間の両端の名前。`Calendar` を参照 |
| `rangeEndLabel?` | `string` | — |  |
| `placeholder?` | `string` | — | 選択前にボタンに表示する文言 |
| `defaultOpen?` | `boolean` | — | マウント時に開く |
| `onOpenChange?` | `(open: boolean) => void` | — |  |
| `disabled?` | `boolean` | — |  |
| `formatValue?` | `(range: CalendarRange, locale?: string) => string` | — | 選択した期間のボタン上の表記 |
| `dialogLabel?` | `string` | — |  |
| `rangeSeparator?` | `string` | — | `Intl` が期間を表記できないときだけ使用。`rangeLabel` を参照 |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `DateTimePicker`

インポート例　`import { DateTimePicker } from '@hozo/ui'`

カレンダーと時計で日時を選ぶボタン。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — | 表示テキストとは異なる名前をボタンに付ける |
| `children?` | `(time: DateTimeHalf) => ReactNode` | — | 時刻を扱う部分 |
| `value?` | `CalendarDateTime` | — |  |
| `onChange?` | `(value: CalendarDateTime) => void` | — |  |
| `defaultMonth?` | `CalendarMonth` | — |  |
| `month?` | `CalendarMonth` | — | 呼び出し側で制御するグリッドの表示月 |
| `onMonthChange?` | `(month: CalendarMonth) => void` | — |  |
| `min?` | `CalendarDateTime` | — | 日付に時刻を含めて境界を指定できる完全な値 |
| `max?` | `CalendarDateTime` | — |  |
| `locale?` | `string` | — | 月、曜日、日、時の表記に使う BCP 47 タグ |
| `firstDayOfWeek?` | `0 \| 1 \| 2 \| 3 \| 4 \| 5 \| 6` | — |  |
| `today?` | `CalendarDate` | — | グリッドで今日として示す日付 |
| `weeks?` | `number` | — |  |
| `previousMonthLabel?` | `string` | — |  |
| `nextMonthLabel?` | `string` | — |  |
| `todayLabel?` | `string` | — | Native で今日を示す語句。`Calendar` を参照 |
| `renderDay?` | `(day: CalendarDay) => ReactNode` | — |  |
| `placeholder?` | `string` | — | 選択前にボタンに表示する文言 |
| `defaultOpen?` | `boolean` | — | マウント時に開く |
| `onOpenChange?` | `(open: boolean) => void` | — |  |
| `disabled?` | `boolean` | — |  |
| `formatValue?` | `(value: CalendarDateTime, locale?: string) => string` | — | ボタン上の値の表記と読み上げ方 |
| `dialogLabel?` | `string` | — |  |
| `hour12?` | `boolean` | — | ロケールに基づく既定値を上書き。`usesTwelveHour` を参照 |
| `doneLabel?` | `string` | — |  |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Dialog`

インポート例　`import { Dialog } from '@hozo/ui'`

パネルと背景の幕を表示するモーダルダイアログ。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — | ダイアログのアクセシブルネーム |
| `open?` | `boolean` | — | ダイアログを表示中か |
| `children?` | `ReactNode` | — |  |
| `restoreFocusTo?` | `RefObject<HTMLElement \| null>` | — | 閉じるときに、開く直前とは別の要素へフォーカスを戻す場合の対象 |
| `onClose?` | `() => void` | — | Escape やフォームの終了操作でブラウザーが閉じるよう要求したときに呼び出す関数 |
| `accessibilityLabelledBy?` | `string` | — | 名前の重複を避けるために参照する内部の要素 ID。通常は見出し（#1715） |
| `closeOnBackdropPress?` | `boolean` | — | パネル背後の背景を押すと `onClose` を呼ぶ（#1715） |
| `accessibilityHint?` | `string` | — |  |
| `hozoAlertDescribedBy?` | `string` | — |  |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`, `accessibilityLabelledBy`, `accessibilityHint`

### `Drawer`

インポート例　`import { Drawer } from '@hozo/ui'`

画面の端に表示するモーダルパネル。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — | ドロワーのアクセシブルネーム |
| `open?` | `boolean` | — | ドロワーを表示中か |
| `children?` | `ReactNode` | — |  |
| `onClose?` | `() => void` | — | Escape や背景の押下による終了要求で呼び出す関数 |
| `accessibilityLabelledBy?` | `string` | — | 表示済みの名前を参照するドロワー内の要素 ID |
| `portal?` | `boolean` | — | ドロワーをポータルホストに描画するか |
| `side?` | `"end" \| "left" \| "right" \| "start"` | `'left'` |  |

アクセシビリティ用のプロパティ　`accessibilityLabel`, `accessibilityLabelledBy`

### `ErrorBoundary`

インポート例　`import { ErrorBoundary } from '@hozo/ui'`

子要素の描画中に例外が発生した場合に代替表示に切り替えるコンポーネント。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — |  |

### `ErrorFallback`

インポート例　`import { ErrorFallback } from '@hozo/ui'`

`ErrorBoundary` のメッセージと再試行ボタンを単独で表示。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `title?` | `string` | — | 既定は「Something went wrong」。`hozo.errorBoundary.title` で翻訳可能 |
| `message?` | `ReactNode` | — | 起きたことと次に取るべき対応 |
| `retryLabel?` | `string` | — | リセットボタンの文言 |
| `actions?` | `ReactNode` | — | 「Try again」の後に置くホームへのリンクや問い合わせなどの追加操作 |
| `details?` | `boolean` | `false` | メッセージの下に発生した例外を表示 |

スタイル指定用のスロット　`className`

### `Field`

インポート例　`import { Field } from '@hozo/ui'`

ラベル、説明、エラーを内部の操作要素に関連付けるコンポーネント。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children` | `(control: FieldControl) => ReactNode` | — | 必要なプロパティを受け取る操作要素 |
| `label` | `ReactNode` | — |  |
| `accessibilityLabel?` | `string` | — | `label` が文字列でない場合の操作要素の名前 |
| `description?` | `ReactNode` | — | 規則、書式、記入例 |
| `error?` | `ReactNode` | — | エラーの内容 |
| `controlId?` | `string` | — | 呼び出し側が既に持っている操作要素の ID（#2478） |
| `required?` | `boolean` | — | ラベルに印を付けて読み上げで伝える |

スタイル指定用のスロット　`className`, `descriptionClassName`, `errorClassName`, `labelClassName`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `FileDropzone`

インポート例　`import { FileDropzone } from '@hozo/ui'`

ファイルをドロップするか、押してファイル選択画面を開く領域。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel` | `string` | — | 「プロフィール写真をアップロード」などの操作名 |
| `onFilesSelected?` | `(files: PickedFile[]) => void` | — | `accept`、サイズ、個数の条件を満たしたファイル |
| `onRejected?` | `(rejections: FileRejection[]) => void` | — | 拒否したファイルとそれぞれの理由 |
| `disabled?` | `boolean` | — |  |
| `children?` | `ReactNode` | — | 領域の表示内容。通常は操作手順 |
| `pickFiles?` | `{}` | — | React Native 専用のアプリ独自のファイル選択機能 |
| `accept?` | `readonly string[]` | — |  |
| `maxSize?` | `number` | — |  |
| `minSize?` | `number` | — |  |
| `multiple?` | `boolean` | — | 有効にしない限り 1 ファイルのみ |
| `maxFiles?` | `number` | — | `multiple` 有効時に一度に選べる最大数 |

スタイル指定用のスロット　`className`, `activeClassName`

アクセシビリティ用のプロパティ　`accessibilityLabel` (`accessibilityLabel` required)

### `Form`

インポート例　`import { Form } from '@hozo/ui'`

送信処理を一元化するフォーム。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — | ランドマークとして識別するためのフォームのアクセシブルネーム |
| `children?` | `ReactNode` | — |  |
| `accessibilityLabelledBy?` | `string` | — |  |
| `onSubmit?` | `() => void` | — | 無効な欄がない状態で送信したときに呼び出す関数 |
| `focusInvalidOnSubmit?` | `boolean` | — | 送信時に無効な欄へフォーカスを移すか |

アクセシビリティ用のプロパティ　`accessibilityLabel`, `accessibilityLabelledBy`

### `GanttChart`

インポート例　`import { GanttChart } from '@hozo/ui'`

作業を日・週・月の目盛りに並べ、担当者の稼働日に応じた長さのバーで示すガントチャート。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `tasks` | `readonly GanttTask[]` | — | 1 行ずつ表示する作業。渡した順に並ぶ |
| `people?` | `readonly GanttPerson[]` | — | 作業の `assigneeId` に対応する名前 |
| `capacity?` | `GanttCapacity` | — | その人がその日にこの作業へ使える割合。`0` から `1` |
| `title?` | `string` | — | チャートの上に表示する任意の見出し |
| `from?` | `CalendarDate` | — | 表示する最初の日 |
| `to?` | `CalendarDate` | — | 表示する最後の日 |
| `scale?` | `"day" \| "month" \| "week"` | — | 外部で制御する目盛り |
| `defaultScale?` | `"day" \| "month" \| "week"` | `'day'` | 内部で管理する場合の最初の目盛り |
| `onScaleChange?` | `(scale: GanttScale) => void` | — | 目盛りを切り替えたときに呼び出す関数 |
| `selectedTaskId?` | `string` | — | 外部で制御する選択中の作業 ID |
| `defaultSelectedTaskId?` | `string` | — | 内部で管理する場合に最初に選択する作業 ID |
| `onSelectTask?` | `(task: GanttTask \| null) => void` | — | 作業を選択したとき、または選択中の作業をもう一度押したときに呼び出す関数 |
| `today?` | `CalendarDate` | — | 今日として示す日 |
| `firstDayOfWeek?` | `0 \| 1 \| 2 \| 3 \| 4 \| 5 \| 6` | — | 週の最初の曜日 |
| `locale?` | `string` | — | 日付に使う BCP 47 言語タグ |
| `accessibilityLabel?` | `string` | — | チャートのアクセシブルネーム |
| `emptyMessage?` | `string` | — | `tasks` が空のときのメッセージ |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `ImageAnnotator`

インポート例　`import { ImageAnnotator } from '@hozo/ui'`

画像の相対座標に置いたピンや矩形と、読み上げ可能な注釈一覧を同期するツール。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `src` | `string` | — | 画像の URI（HTTP(S)、ローカル素材、インラインデータ） |
| `alt` | `string` | — | 元の画像や図面を説明する代替テキスト |
| `annotations?` | `readonly ImageAnnotation[]` | — | 外部で制御する注釈の配列 |
| `defaultAnnotations?` | `readonly ImageAnnotation[]` | — | 内部で管理する場合の初期注釈 |
| `onAnnotationsChange?` | `(annotations: ImageAnnotation[]) => void` | — | 注釈の追加、移動、編集、削除時に呼び出す関数 |
| `selectedId?` | `string` | — | 外部で制御する選択中の注釈 ID |
| `defaultSelectedId?` | `string` | — | 内部で管理する場合に最初に選択する注釈 ID |
| `onSelectAnnotation?` | `(annotation: ImageAnnotation \| null) => void` | — | 画像または一覧で選択が変わったときに呼び出す関数 |
| `title?` | `string` | — | 注釈ツールのヘッダーに表示する任意の見出し |
| `aspectRatio?` | `number` | — | 画像本来の幅を高さで割った値 |
| `readOnly?` | `boolean` | `false` | 注釈の追加、移動、編集、削除を無効化 |
| `accessibilityLabel?` | `string` | — | 注釈領域のアクセシブルネーム |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`alt`, `accessibilityLabel`

### `Input`

インポート例　`import { Input } from '@hozo/ui'`

ラベル、説明、エラーを Field で関連付けるテキスト入力欄。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `multiline?` | `boolean` | — | 複数行の入力欄を使用 |
| `children?` | `ReactNode` | — |  |
| `value?` | `string` | — |  |
| `onChangeText?` | `(text: string) => void` | — |  |
| `placeholder?` | `string` | — |  |
| `disabled?` | `boolean` | — |  |

スタイル指定用のスロット　`className`

### `InputGroup`

インポート例　`import { InputGroup } from '@hozo/ui'`

枠内に単位、アイコン、ボタンを置ける入力欄。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children` | `ReactNode` | — | `Input` 1 つと、その隣に配置する `InputGroupStart` または `InputGroupEnd` |

スタイル指定用のスロット　`className`

### `InputGroupEnd`

インポート例　`import { InputGroupEnd } from '@hozo/ui'`

`InputGroup` の入力欄の後に置く要素。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children` | `ReactNode` | — |  |

スタイル指定用のスロット　`className`

### `InputGroupStart`

インポート例　`import { InputGroupStart } from '@hozo/ui'`

`InputGroup` の入力欄の前に置く要素。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children` | `ReactNode` | — |  |

スタイル指定用のスロット　`className`

### `Listbox`

インポート例　`import { Listbox } from '@hozo/ui'`

単一選択と複数選択に対応したリスト。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `options` | `readonly ListboxOption<T>[]` | — |  |
| `multiple?` | `boolean` | — |  |
| `accessibilityLabel?` | `string` | — |  |
| `value?` | `T \| readonly T[]` | — |  |
| `defaultValue?` | `T \| readonly T[]` | — |  |
| `onValueChange?` | `(value: T) => void \| (value: T[]) => void` | — |  |
| `orientation?` | `"both" \| "horizontal" \| "vertical"` | — |  |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Markdown`

インポート例　`import { Markdown } from '@hozo/ui/markdown'`

エージェントの回答など実行時に届く Markdown を Web と React Native で表示するコンポーネント。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children` | `string` | — | Markdown のソース |
| `onLinkPress?` | `(href: string) => void` | — | リンクを押すと移動先を渡して呼び出す関数。自動では開かない |

スタイル指定用のスロット　`className`

### `Menu`

インポート例　`import { Menu } from '@hozo/ui'`

ボタンを押すと開くコマンド一覧。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `items` | `readonly MenuItem[]` | — |  |
| `trigger` | `ReactNode` | — | メニューを開くボタン |
| `accessibilityLabel?` | `string` | — | メニューのアクセシブルネーム |
| `defaultOpen?` | `boolean` | — | `Popover` や `Tooltip` と同様にマウント時に開き、選択可能な先頭項目をアクティブにする |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `NativeSelect`

インポート例　`import { NativeSelect } from '@hozo/ui'`

閉じたときの外観を変更できるプラットフォーム標準の選択欄。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `options` | `readonly NativeSelectOption[]` | — |  |
| `accessibilityLabel?` | `string` | — |  |
| `cancelLabel?` | `string` | — | Native の代替表示で使う閉じる操作の文言 |
| `accessibilityLabelledBy?` | `string` | — |  |
| `value?` | `string` | — |  |
| `defaultValue?` | `string` | — |  |
| `onValueChange?` | `(value: string) => void` | — |  |
| `placeholder?` | `string` | — | 未選択時に値が空の選択肢として表示する文言 |
| `aria-invalid?` | `boolean` | — |  |
| `disabled?` | `boolean` | — |  |
| `name?` | `string` | — |  |
| `id?` | `string` | — |  |
| `aria-describedby?` | `string` | — | `Field` から操作要素に渡される 3 属性を同名で受け取る |
| `aria-required?` | `boolean` | — |  |
| `onFocus?` | `() => void` | — |  |
| `onBlur?` | `() => void` | — |  |

アクセシビリティ用のプロパティ　`accessibilityLabel`, `accessibilityLabelledBy`, `aria-invalid`, `aria-describedby`, `aria-required`

### `NumberInput`

インポート例　`import { NumberInput } from '@hozo/ui'`

値を増減するボタン付きの数値入力欄。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel` | `string` | — | 入力欄の名前 |
| `value?` | `number` | — |  |
| `defaultValue?` | `number` | — |  |
| `onValueChange?` | `(value: number \| null) => void` | — |  |
| `min?` | `number` | — |  |
| `max?` | `number` | — |  |
| `step?` | `number` | `1` | 1 回の移動幅と丸めの精度 |
| `disabled?` | `boolean` | — |  |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel` (`accessibilityLabel` required)

### `OtpInput`

インポート例　`import { OtpInput } from '@hozo/ui'`

ワンタイムコードや暗証番号を桁ごとに区切って表示する単一の入力欄。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel` | `string` | — | 「認証コード」など入力欄の名前 |
| `length?` | `number` | — | コードの文字数。既定は 6 |
| `value?` | `string` | — |  |
| `defaultValue?` | `string` | — |  |
| `onChange?` | `(value: string) => void` | — |  |
| `onComplete?` | `(value: string) => void` | — | 全桁が揃った時点でコードを渡して呼び出す関数 |
| `type?` | `"number" \| "text"` | — | `'number'` は数字のみを受け付けテンキーを表示。`'text'` は英字も許可 |
| `mask?` | `boolean` | — | 暗証番号用に各文字を点で隠し、パスワードとして入力 |
| `autoFocus?` | `boolean` | — |  |
| `disabled?` | `boolean` | — |  |
| `readOnly?` | `boolean` | — |  |
| `showCaret?` | `boolean` | — | 実際の選択位置に点滅しない仮想カーソルを表示。false で無効化 |

スタイル指定用のスロット　`className`, `activeCellClassName`, `cellClassName`, `filledCellClassName`, `inputClassName`

アクセシビリティ用のプロパティ　`accessibilityLabel` (`accessibilityLabel` required)

### `Pagination`

インポート例　`import { Pagination } from '@hozo/ui'`

前後のページとページ番号で移動するナビゲーション。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `pageCount` | `number` | — |  |
| `page?` | `number` | — | 現在のページ（1 始まり） |
| `defaultPage?` | `number` | — |  |
| `onPageChange?` | `(page: number) => void` | — |  |
| `siblingCount?` | `number` | — | 現在のページの前後に表示する数。既定は各 1 |
| `boundaryCount?` | `number` | — | 両端に常に表示するページ数。既定は各 1 |
| `getPageHref?` | `(page: number) => string` | — | 各ページを指定のアドレスへのリンクにする |
| `accessibilityLabel?` | `string` | — | ナビゲーション名。既定は「Pagination」 |
| `previousIcon?` | `ReactNode` | — | 前後の移動ボタンの表示。既定は山形の矢印 |
| `nextIcon?` | `ReactNode` | — |  |

スタイル指定用のスロット　`className`, `currentItemClassName`, `disabledItemClassName`, `ellipsisClassName`, `itemClassName`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `PasswordInput`

インポート例　`import { PasswordInput } from '@hozo/ui'`

入力内容を表示するボタン付きのパスワード欄。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — |  |
| `value?` | `string` | — |  |
| `placeholder?` | `string` | — |  |
| `disabled?` | `boolean` | — |  |
| `onChangeText?` | `(text: string) => void` | — |  |

スタイル指定用のスロット　`className`

### `Popover`

インポート例　`import { Popover } from '@hozo/ui'`

開いたボタンを基準に配置するパネル。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `trigger` | `ReactNode` | — | パネルを開くボタンの文言 |
| `accessibilityLabel?` | `string` | — | パネルのアクセシブルネーム |
| `open?` | `boolean` | — | 呼び出し側で制御する開閉状態 |
| `children?` | `ReactNode` | — | 呼び出し側が指定する任意のパネル内容 |
| `accessibilityLabelledBy?` | `string` | — | 表示済みの名前を参照するパネル内の要素 ID |
| `defaultOpen?` | `boolean` | — | マウント時に開き、以後は内部で管理 |
| `onOpenChange?` | `(open: boolean) => void` | — |  |
| `disabled?` | `boolean` | — |  |
| `modal?` | `boolean` | — | 開いている間、ページの他の部分を操作できなくするか |
| `placement?` | `"bottom-end" \| "bottom-start" \| "bottom" \| "left-end" \| "left-start" \| "left" \| "right-end" \| "right-start" \| "right" \| "top-end" \| "top-start" \| "top"` | — |  |
| `offset?` | `number` | — |  |
| `triggerAccessibilityLabel?` | `string` | — | アイコンだけの「その他」ボタンなど、表示文字のないトリガーの名前（#1716） |
| `triggerAccessibilityHint?` | `string` | — | トリガーの説明（`aria-description`、`accessibilityHint`） |
| `triggerTestID?` | `string` | — | トリガーのテスト ID（`data-testid`、`testID`） |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`, `accessibilityLabelledBy`

### `Progress`

インポート例　`import { Progress } from '@hozo/ui'`

進捗や処理中であることを示すバー。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `value?` | `number` | — | 0 から `max` までの進捗 |
| `max?` | `number` | `100` | `value` に対する最大値 |
| `accessibilityLabel?` | `string` | — | 「photo.jpg をアップロード中」などの処理内容 |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `RadioGroup`

インポート例　`import { RadioGroup } from '@hozo/ui'`

複数の候補から 1 つを選ぶラジオボタンのグループ。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `options` | `readonly RadioOption<T>[]` | — |  |
| `accessibilityLabel?` | `string` | — |  |
| `value?` | `T` | — |  |
| `defaultValue?` | `T` | — |  |
| `onValueChange?` | `(value: T) => void` | — |  |
| `orientation?` | `"both" \| "horizontal" \| "vertical"` | — |  |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `ResizablePane`

インポート例　`import { ResizablePane } from '@hozo/ui'`

ドラッグ、キーボード、スクリーンリーダーで幅や高さを調整できるペイン。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `side` | `"bottom" \| "end" \| "start" \| "top"` | — |  |
| `label` | `string` | — |  |
| `children` | `ReactNode` | — |  |
| `min` | `number` | — |  |
| `max` | `number` | — |  |
| `size?` | `number` | — |  |
| `defaultSize?` | `number` | — |  |
| `onSizeChange?` | `(size: number) => void` | — |  |
| `onSizeCommit?` | `(size: number) => void` | — |  |
| `onSizeCancel?` | `() => void` | — | ドラッグ中止時は確定せず元のサイズに戻す |
| `step?` | `number` | — |  |
| `bigStep?` | `number` | — |  |
| `largeStep?` | `number` | — | 元の RFC に合わせた bigStep の別名 |
| `collapsible?` | `boolean` | — |  |
| `collapsedSize?` | `number` | — |  |
| `collapsed?` | `boolean` | — |  |
| `onCollapsedChange?` | `(collapsed: boolean) => void` | — |  |
| `valueText?` | `(size: number) => string` | — |  |

スタイル指定用のスロット　`className`, `handleClassName`, `paneClassName`

### `ResourceScheduler`

インポート例　`import { ResourceScheduler } from '@hozo/ui'`

予約の重なりを分けて表示し、競合の絞り込みや空き時間の選択ができるスケジューラー。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `resources` | `readonly ScheduleResource[]` | — | 行として表示する人、部屋、機材など |
| `bookings` | `readonly ScheduleBooking[]` | — | 各対象に割り当てた予約 |
| `title?` | `string` | — | スケジューラーのヘッダーに表示する任意の見出し |
| `startMin?` | `number` | — | 午前 0 時からの分数で指定する表示開始時刻 |
| `endMin?` | `number` | — | 午前 0 時からの分数で指定する表示終了時刻 |
| `stepMin?` | `number` | — | 空き枠の長さ（分）。最短 `5` 分 |
| `selectedBookingId?` | `string` | — | 外部で制御する選択中の予約 ID |
| `defaultSelectedBookingId?` | `string` | — | 内部で管理する場合に最初に選択する予約 ID |
| `onSelectBooking?` | `(booking: ScheduleBooking \| null) => void` | — | 予約の選択時と解除時に呼び出す関数 |
| `selectedSlot?` | `FreeTimeSlot` | — | 外部で制御する選択中の空き枠 |
| `defaultSelectedSlot?` | `FreeTimeSlot` | — | 内部で管理する場合に最初に選択する空き枠 |
| `onSelectSlot?` | `(slot: FreeTimeSlot \| null) => void` | — | 空き枠の選択時と解除時に呼び出す関数 |
| `accessibilityLabel?` | `string` | — | スケジューラー領域のアクセシブルネーム |
| `emptyMessage?` | `string` | — | `resources` が空のときのメッセージ |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `SearchInput`

インポート例　`import { SearchInput } from '@hozo/ui'`

入力を消去するボタン付きの検索欄。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `value?` | `string` | — |  |
| `defaultValue?` | `string` | `''` |  |
| `onValueChange?` | `(value: string) => void` | — |  |
| `onSearch?` | `(value: string) => void` | — | Enter またはキーボードの検索キー |
| `children?` | `ReactNode` | — |  |
| `placeholder?` | `string` | — |  |
| `disabled?` | `boolean` | — |  |

スタイル指定用のスロット　`className`

### `SegmentedControl`

インポート例　`import { SegmentedControl } from '@hozo/ui'`

選択肢を帯状に並べたラジオボタンのグループ。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `options` | `readonly RadioOption<T>[]` | — |  |
| `accessibilityLabel?` | `string` | — |  |
| `value?` | `T` | — |  |
| `defaultValue?` | `T` | — |  |
| `onValueChange?` | `(value: T) => void` | — |  |

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Select`

インポート例　`import { Select } from '@hozo/ui'`

ページのスタイルに合わせた一覧を開き、1 項目を選ぶコントロール。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `options` | `readonly (SelectOption \| SelectGroup)[]` | — | 選択肢または選択肢のグループ |
| `accessibilityLabel?` | `string` | — |  |
| `accessibilityLabelledBy?` | `string` | — |  |
| `value?` | `string` | — |  |
| `defaultValue?` | `string` | — |  |
| `onValueChange?` | `(value: string) => void` | — |  |
| `placeholder?` | `string` | — | 何も選んでいない間の表示 |
| `defaultOpen?` | `boolean` | — | 監査で内容を確認できるよう `Combobox` と同様にマウント時に一覧を開く |
| `aria-invalid?` | `boolean` | — |  |
| `disabled?` | `boolean` | — |  |
| `accessibilityHint?` | `string` | — | React Native 用の指定。ここでは受け取るだけで使用しない |
| `name?` | `string` | — | Web フォームでこの名前で値を送信 |
| `id?` | `string` | — | `Field` から操作要素に渡す情報 |
| `aria-describedby?` | `string` | — |  |
| `aria-required?` | `boolean` | — |  |
| `onFocus?` | `() => void` | — |  |
| `onBlur?` | `() => void` | — |  |
| `nativeID?` | `string` | — |  |

アクセシビリティ用のプロパティ　`accessibilityLabel`, `accessibilityLabelledBy`, `aria-invalid`, `accessibilityHint`, `aria-describedby`, `aria-required`

### `Separator`

インポート例　`import { Separator } from '@hozo/ui'`

グループを縦または横に区切る 1px の線。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — |  |

スタイル指定用のスロット　`className`

### `Skeleton`

インポート例　`import { Skeleton } from '@hozo/ui'`

読み込み中にコンテンツの形を示すプレースホルダー。

スタイル指定用のスロット　`className`

### `Slider`

インポート例　`import { Slider } from '@hozo/ui'`

つまみの大きさが 24px のスライダー。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — |  |
| `value?` | `number` | — |  |
| `min?` | `number` | — |  |
| `max?` | `number` | — |  |
| `defaultValue?` | `number` | — |  |
| `onValueChange?` | `(value: number) => void` | — |  |
| `disabled?` | `boolean` | — |  |
| `step?` | `number` | — | キーやドラッグで変更できる最小単位 |
| `orientation?` | `"horizontal" \| "vertical"` | — |  |
| `keyStep?` | `number` | — | ドラッグより大きく動かしたい場合の矢印キーの刻み幅。録音をドラッグで 0.1 秒、キーで 1 秒ずつ移動する場合など |
| `bigStep?` | `number` | — | PageUp と PageDown の移動幅 |
| `onValueCommit?` | `(value: number) => void` | — | ドラッグやキー操作が終了したときに呼び出す関数 |
| `onValueCancel?` | `() => void` | — | 中止またはキャプチャを失ったドラッグは確定しない |
| `valueText?` | `(value: number) => string` | — | 数値だけでは伝わらない場合の値の呼び方 |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Spinner`

インポート例　`import { Spinner } from '@hozo/ui'`

完了時刻が分からない処理で表示する回転リング。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `size?` | `"lg" \| "md" \| "sm"` | `'md'` |  |
| `accessibilityLabel?` | `string` | — | 読み込み中の対象 |
| `decorative?` | `boolean` | `false` | 隣の文字が説明済みの場合に読み上げを省略。両環境でロールも名前も付けず、読み上げの移動先にしない |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Splitter`

インポート例　`import { Splitter } from '@hozo/ui'`

`ResizablePane` と併用する仕切り。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `label` | `string` | — |  |
| `controls` | `string` | — |  |
| `min` | `number` | — |  |
| `max` | `number` | — |  |
| `side?` | `"bottom" \| "end" \| "start" \| "top"` | — |  |
| `orientation?` | `"horizontal" \| "vertical"` | — |  |
| `size?` | `number` | — |  |
| `defaultSize?` | `number` | — |  |
| `onSizeChange?` | `(size: number) => void` | — |  |
| `onSizeCommit?` | `(size: number) => void` | — |  |
| `onSizeCancel?` | `() => void` | — | ドラッグ中止時は確定せず元のサイズに戻す |
| `step?` | `number` | — |  |
| `bigStep?` | `number` | — |  |
| `largeStep?` | `number` | — | 元の RFC に合わせた bigStep の別名 |
| `collapsible?` | `boolean` | — |  |
| `collapsedSize?` | `number` | — |  |
| `collapsed?` | `boolean` | — |  |
| `onCollapsedChange?` | `(collapsed: boolean) => void` | — |  |
| `valueText?` | `(size: number) => string` | — |  |

スタイル指定用のスロット　`className`

### `Stack`

インポート例　`import { Stack } from '@hozo/ui'`

4 段階の間隔を指定して子要素を縦か横に並べるコンテナ。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — |  |
| `direction?` | `"column" \| "row"` | `'column'` |  |
| `gap?` | `"loose" \| "none" \| "normal" \| "tight"` | `'normal'` |  |
| `align?` | `"center" \| "end" \| "start" \| "stretch"` | `'stretch'` | 交差軸方向の配置 |

スタイル指定用のスロット　`className`

### `Stepper`

インポート例　`import { Stepper } from '@hozo/ui'`

複数の手順のうち、どこまで進んだかを示す表示。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `steps` | `readonly Step[]` | — |  |
| `activeStep` | `number` | — | 現在のステップ（0 始まり） |
| `onStepPress?` | `(index: number) => void` | — | 各ステップをボタンにする。前に戻る操作や、アプリで許可した場合は先に進む操作に使用 |
| `accessibilityLabel?` | `string` | — | 一覧の名前。既定は「Progress」 |

スタイル指定用のスロット　`className`, `completedIndicatorClassName`, `completedStepClassName`, `currentIndicatorClassName`, `currentStepClassName`, `descriptionClassName`, `errorIndicatorClassName`, `errorStepClassName`, `indicatorClassName`, `stepClassName`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Switch`

インポート例　`import { Switch } from '@hozo/ui'`

オンとオフを切り替えるスイッチ。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — | `children` から求めた名前を上書き |
| `children?` | `ReactNode` | — | ラベルとアクセシブルネーム |
| `disabled?` | `boolean` | — |  |
| `checked?` | `boolean` | — |  |
| `defaultChecked?` | `boolean` | — |  |
| `onCheckedChange?` | `(checked: boolean) => void` | — |  |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Table`

インポート例　`import { Table } from '@hozo/ui'`

キャプション、見出しセル、行の区切り線を持つ小さな表。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — |  |

スタイル指定用のスロット　`className`

### `TableBody`

インポート例　`import { TableBody } from '@hozo/ui'`

`Table` と併用。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — |  |

スタイル指定用のスロット　`className`

### `TableCaption`

インポート例　`import { TableCaption } from '@hozo/ui'`

`Table` と併用。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — |  |

スタイル指定用のスロット　`className`

### `TableCell`

インポート例　`import { TableCell } from '@hozo/ui'`

`Table` と併用。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `align?` | `"center" \| "end" \| "start"` | `'start'` | 文字の配置。金額には `end` を使用 |
| `children?` | `ReactNode` | — |  |

スタイル指定用のスロット　`className`

### `TableFooter`

インポート例　`import { TableFooter } from '@hozo/ui'`

`Table` と併用。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — |  |

スタイル指定用のスロット　`className`

### `TableHead`

インポート例　`import { TableHead } from '@hozo/ui'`

`Table` と併用。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `align?` | `"center" \| "end" \| "start"` | `'start'` | 文字の配置。金額には `end` を使用 |
| `children?` | `ReactNode` | — |  |

スタイル指定用のスロット　`className`

### `TableHeader`

インポート例　`import { TableHeader } from '@hozo/ui'`

`Table` と併用。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — |  |

スタイル指定用のスロット　`className`

### `TableRow`

インポート例　`import { TableRow } from '@hozo/ui'`

`Table` と併用。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `onPress?` | `(event: MouseEvent<HTMLTableRowElement, MouseEvent>) => void` | — | 行内の操作要素が処理しなかった押下を受け取る。`ListItem` と同様にポインターとタッチ用で、キーボードと読み上げには行内の操作要素を使用 |
| `children?` | `ReactNode` | — |  |

スタイル指定用のスロット　`className`

### `TableSelectCell`

インポート例　`import { TableSelectCell } from '@hozo/ui'`

`Table` と併用。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `label` | `string` | — | 行名や「すべての注文を選択」などチェックボックスの読み上げ名 |
| `checked` | `"mixed" \| boolean` | — |  |
| `onCheckedChange` | `() => void` | — |  |
| `disabled?` | `boolean` | — |  |

スタイル指定用のスロット　`className`

### `TableSelectHead`

インポート例　`import { TableSelectHead } from '@hozo/ui'`

`Table` と併用。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `label` | `string` | — | 行名や「すべての注文を選択」などチェックボックスの読み上げ名 |
| `checked` | `"mixed" \| boolean` | — |  |
| `onCheckedChange` | `() => void` | — |  |
| `disabled?` | `boolean` | — |  |

スタイル指定用のスロット　`className`

### `TableSortHead`

インポート例　`import { TableSortHead } from '@hozo/ui'`

`Table` と併用。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children` | `string` | — | 列名 |
| `column` | `Column` | — | `sort.column` と同じ形式の列識別子 |
| `sort` | `TableSort<Column>` | — | 現在の並び順。見出しで表せない場合は `null` |
| `onSortChange` | `(sort: TableSort<Column>) => void` | — | 押すとこの列の昇順を要求し、既に昇順なら降順を要求 |
| `align?` | `"center" \| "end" \| "start"` | `'start'` | 文字の配置。金額には `end` を使用 |

スタイル指定用のスロット　`className`

### `Tabs`

インポート例　`import { Tabs } from '@hozo/ui'`

タブと切り替え先のパネル。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `tabs` | `readonly Tab[]` | — |  |
| `accessibilityLabel?` | `string` | — | タブ列のアクセシブルネーム |
| `orientation?` | `"both" \| "horizontal" \| "vertical"` | — |  |
| `defaultIndex?` | `number` | — | 内部で管理する場合の表示タブ |
| `index?` | `number` | — | 呼び出し側で制御する表示タブ |
| `onIndexChange?` | `(index: number) => void` | — |  |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `TextArea`

インポート例　`import { TextArea } from '@hozo/ui'`

入力に応じて高さが変わる複数行のテキスト欄。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — | `Field` から名前が渡されない場合の入力欄のアクセシブルネーム |
| `accessibilityLabelledBy?` | `string` | — |  |
| `value?` | `string` | — |  |
| `defaultValue?` | `string` | — |  |
| `placeholder?` | `string` | — |  |
| `aria-invalid?` | `boolean` | — |  |
| `disabled?` | `boolean` | — |  |
| `readOnly?` | `boolean` | — |  |
| `maxLength?` | `number` | — |  |
| `name?` | `string` | — |  |
| `id?` | `string` | — |  |
| `aria-describedby?` | `string` | — | `{...control}` を使えるよう `Field` が渡す 3 属性を同名で受け取る |
| `aria-required?` | `boolean` | — |  |
| `onFocus?` | `() => void` | — |  |
| `onBlur?` | `() => void` | — |  |
| `onChangeText?` | `(text: string) => void` | — |  |
| `autoGrow?` | `boolean` | — | 内容に合わせて入力欄を伸ばすか |
| `minRows?` | `number` | — | 最小行数 |
| `maxRows?` | `number` | — | 最大行数。超えると内部でスクロール |
| `formatCount?` | `(remaining: number, maxLength: number) => string` | — | 文字数の読み上げ方 |
| `announceRemaining?` | `number` | — | 自動で読み上げを開始する残り文字数 |
| `rows?` | `number` | — |  |

アクセシビリティ用のプロパティ　`accessibilityLabel`, `accessibilityLabelledBy`, `aria-invalid`, `aria-describedby`, `aria-required`

### `TimePicker`

インポート例　`import { TimePicker } from '@hozo/ui'`

時と分を入力する欄。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — | カタログを持たない Hozo に渡す操作部の文言 |
| `value?` | `CalendarTime` | — |  |
| `onChange?` | `(time: CalendarTime) => void` | — |  |
| `min?` | `CalendarTime` | — |  |
| `max?` | `CalendarTime` | — |  |
| `locale?` | `string` | — | 数字と午前・午後の表記に使う BCP 47 タグ |
| `defaultValue?` | `CalendarTime` | — | 内部で管理する場合の初期時刻 |
| `disabled?` | `boolean` | — |  |
| `hour12?` | `boolean` | — | ロケールに基づく既定値を上書き。`usesTwelveHour` を参照 |
| `step?` | `number` | — | 分の入力欄の刻み幅 |
| `hourFieldLabel?` | `string` | — |  |
| `minuteFieldLabel?` | `string` | — |  |
| `periodFieldLabel?` | `string` | — |  |
| `periodLabels?` | `{ am: string; pm: string; }` | — | `Intl` で取得できない場合の午前と午後の表示 |
| `increaseLabel?` | `string` | — | 各矢印の名前 |
| `decreaseLabel?` | `string` | — |  |
| `emptyLabel?` | `string` | — | 選択前に入力欄に表示する内容 |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Toaster`

インポート例　`import { Toaster } from '@hozo/ui'`

`useToast()` が送った通知を画面の隅に表示。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `accessibilityLabel?` | `string` | — | 一覧の名前 |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `ToastProvider`

インポート例　`import { ToastProvider } from '@hozo/ui'`

通知と表示時間を管理するプロバイダー。`useToast()` の上位に配置。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `children?` | `ReactNode` | — |  |
| `duration?` | `number` | — | トーストの既定の表示時間（ミリ秒） |
| `max?` | `number` | — | 同時に表示する数。残りは順番待ち |

### `Toolbar`

インポート例　`import { Toolbar } from '@hozo/ui'`

Tab キーでひとまとまりとして移動できる操作ボタンの列。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `items` | `readonly ToolbarItem[]` | — |  |
| `orientation?` | `"both" \| "horizontal" \| "vertical"` | — |  |
| `wrap?` | `boolean` | — |  |
| `accessibilityLabel?` | `string` | — |  |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Tooltip`

インポート例　`import { Tooltip } from '@hozo/ui'`

ホバー時やフォーカス時に表示する短いラベル。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `content` | `ReactNode` | — |  |
| `children?` | `ReactNode \| ((props: { ref: RefObject<HTMLElement \| null>; triggerProps: TriggerProps; isOpen: boolean; }) => ReactNode)` | — |  |
| `placement?` | `"bottom-end" \| "bottom-start" \| "bottom" \| "left-end" \| "left-start" \| "left" \| "right-end" \| "right-start" \| "right" \| "top-end" \| "top-start" \| "top"` | — |  |
| `offset?` | `number` | — |  |
| `crossAxisOffset?` | `number` | — |  |
| `flip?` | `boolean` | — |  |
| `shift?` | `boolean` | — |  |
| `portal?` | `boolean` | — |  |
| `arrowPadding?` | `number` | — |  |
| `disabled?` | `boolean` | — | トリガーが無効か |

スタイル指定用のスロット　`className`

### `TraceWaterfall`

インポート例　`import { TraceWaterfall } from '@hozo/ui'`

階層化したスパンのタイムライン。グループの折りたたみ、エラーの絞り込み、読み上げ用リストとの同期に対応。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `spans` | `readonly TraceSpan[]` | — | 処理区間の一次元配列。親子関係は `parentId` から算出 |
| `title?` | `string` | — | タイムラインのヘッダーに表示する任意の見出し |
| `selectedId?` | `string` | — | 外部で制御する選択中の区間 ID |
| `defaultSelectedId?` | `string` | — | 内部で管理する場合に最初に選択する区間 ID |
| `onSelectSpan?` | `(span: TraceSpan \| null) => void` | — | 区間の選択時と解除時に呼び出す関数 |
| `accessibilityLabel?` | `string` | — | タイムライン領域のアクセシブルネーム |
| `emptyMessage?` | `string` | — | `spans` が空のときのメッセージ |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `Tree`

インポート例　`import { Tree } from '@hozo/ui'`

展開と折りたたみができる階層リスト。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `nodes` | `readonly TreeNode[]` | — |  |
| `defaultExpanded?` | `readonly string[]` | — |  |
| `accessibilityLabel?` | `string` | — |  |
| `onSelect?` | `(id: string) => void` | — |  |
| `selectedId?` | `string` | — |  |
| `renderRow?` | `(row: { id: string; label: string; level: number; expanded: boolean; branch: boolean; toggle: () => void; }) => ReactNode` | — | 既定のラベルだけでは足りない場合の行の内容 |

スタイル指定用のスロット　`className`

アクセシビリティ用のプロパティ　`accessibilityLabel`

### `WindowedTable`

インポート例　`import { WindowedTable } from '@hozo/ui'`

数百行のデータを扱え、並べ替えと行選択ができる表。

| プロパティ | 型 | 既定値 | 説明 |
| --- | --- | --- | --- |
| `data` | `readonly Row[]` | — |  |
| `getRowKey` | `(row: Row) => string` | — | 行が移動しても変わらない一意のキー |
| `columns` | `readonly WindowedTableColumn<Row, Column>[]` | — |  |
| `maxHeight` | `number` | — | 見出しを含む表の最大高さ |
| `accessibilityLabel` | `string` | — | 表の名前 |
| `rowHeight?` | `number` | `40` | 論理ピクセル単位。省略時は 40 |
| `sort?` | `TableSort<Column>` | — | 現在の並び順。見出しで表せない場合は `null` |
| `onSortChange?` | `(sort: TableSort<Column>) => void` | — | `sortable` が付いた見出しを押したときの処理 |
| `selection?` | `WindowedTableSelection<Row>` | — | `useRowSelection` の戻り値。各行の `getRowKey` の結果を値として使用 |

アクセシビリティ用のプロパティ　`accessibilityLabel` (`accessibilityLabel` required)

## `@hozo/core` のレイアウト用プリミティブ

Web と React Native の各環境に対応する要素に変換される共通の部品です。

| プリミティブ | 主なプロパティ |
| --- | --- |
| `Article` | `children?`, `role?`, `accessibilityLabel?` |
| `Aside` | `children?`, `role?`, `accessibilityLabel?` |
| `Footer` | `children?`, `role?`, `accessibilityLabel?` |
| `Header` | `children?`, `role?`, `accessibilityLabel?` |
| `Heading` | `level?`, `children?`, `accessibilityLabel?`, `role?` |
| `Image` | `src`, `alt?`, `accessibilityLabel?`, `width?`, `height?`, `role?`, `accessibilityRole?`, `accessibilityState?` |
| `Link` | `href`, `children?`, `accessibilityLabel?`, `onPress?`, `disabled?` |
| `List` | `ordered?`, `children?`, `role?`, `accessibilityLabel?` |
| `ListItem` | `onPress?`, `children?`, `role?`, `accessibilityLabel?` |
| `Main` | `children?`, `role?`, `accessibilityLabel?` |
| `Nav` | `children?`, `role?`, `accessibilityLabel?` |
| `Pressable` | `children?`, `onPress?`, `disabled?`, `accessibilityRole?`, `accessibilityLabel?`, `accessibilityState?`, `href?`, `role?` |
| `ScrollView` | `children?`, `horizontal?`, `accessibilityLabel?`, `accessibilityRole?`, `accessibilityState?`, `role?` |
| `Section` | `children?`, `role?`, `accessibilityLabel?` |
| `Text` | `children?`, `numberOfLines?`, `selectable?`, `role?`, `accessibilityRole?`, `accessibilityState?`, `accessibilityLabel?` |
| `View` | `children?`, `role?`, `accessibilityRole?`, `accessibilityState?`, `accessibilityLabel?` |

## セマンティックトークン

`@hozo/ui/theme.css` で定義されています。

### 色

| トークン | グループ | ライト | ダーク | CSS 変数 |
| --- | --- | --- | --- | --- |
| `hozo-accent` | accent | `#4f39f6` | `#7c86ff` | `--color-hozo-accent` |
| `hozo-accent-hover` | accent | `#432dd7` | `#a3b3ff` | `--color-hozo-accent-hover` |
| `hozo-accent-subtle` | accent | `#eef2ff` | `#1e1a4d` | `--color-hozo-accent-subtle` |
| `hozo-accent-text` | accent | `#432dd7` | `#a3b3ff` | `--color-hozo-accent-text` |
| `hozo-border` | border | `#e2e8f0` | `#314158` | `--color-hozo-border` |
| `hozo-border-strong` | border | `#cad5e2` | `#45556c` | `--color-hozo-border-strong` |
| `hozo-border-subtle` | border | `#f1f5f9` | `#1d293d` | `--color-hozo-border-subtle` |
| `hozo-code-delete` | code | `#9f0712` | `#ffc9c9` | `--color-hozo-code-delete` |
| `hozo-code-delete-bg` | code | `#fef2f2` | `#460809` | `--color-hozo-code-delete-bg` |
| `hozo-code-highlight` | code | `#7b3306` | `#fee685` | `--color-hozo-code-highlight` |
| `hozo-code-highlight-bg` | code | `#fffbeb` | `#461901` | `--color-hozo-code-highlight-bg` |
| `hozo-code-insert` | code | `#006045` | `#a4f4cf` | `--color-hozo-code-insert` |
| `hozo-code-insert-bg` | code | `#ecfdf5` | `#002c22` | `--color-hozo-code-insert-bg` |
| `hozo-danger` | danger | `#e7000b` | `#ff6467` | `--color-hozo-danger` |
| `hozo-danger-subtle` | danger | `#fef2f2` | `#460809` | `--color-hozo-danger-subtle` |
| `hozo-danger-text` | danger | `#c10007` | `#ffa2a2` | `--color-hozo-danger-text` |
| `hozo-focus` | accent | `#4f39f6` | `#7c86ff` | `--color-hozo-focus` |
| `hozo-marker-on-dark` | other | `#ffffff` | `#ffffff` | `--color-hozo-marker-on-dark` |
| `hozo-marker-on-light` | other | `#000000` | `#000000` | `--color-hozo-marker-on-light` |
| `hozo-on-accent` | accent | `#ffffff` | `#020618` | `--color-hozo-on-accent` |
| `hozo-on-danger` | danger | `#ffffff` | `#020618` | `--color-hozo-on-danger` |
| `hozo-presence` | other | `#009966` | `#00d492` | `--color-hozo-presence` |
| `hozo-scrim` | other | `#0f172b` | `#020618` | `--color-hozo-scrim` |
| `hozo-surface` | surface | `#ffffff` | `#0f172b` | `--color-hozo-surface` |
| `hozo-surface-hover` | surface | `#f8fafc` | `#1d293d` | `--color-hozo-surface-hover` |
| `hozo-surface-inverse` | surface | `#0f172b` | `#ffffff` | `--color-hozo-surface-inverse` |
| `hozo-surface-raised` | surface | `#f1f5f9` | `#1d293d` | `--color-hozo-surface-raised` |
| `hozo-surface-sunken` | surface | `#f8fafc` | `#020618` | `--color-hozo-surface-sunken` |
| `hozo-text` | text | `#0f172b` | `#f8fafc` | `--color-hozo-text` |
| `hozo-text-body` | text | `#314158` | `#e2e8f0` | `--color-hozo-text-body` |
| `hozo-text-inverse` | text | `#ffffff` | `#0f172b` | `--color-hozo-text-inverse` |
| `hozo-text-muted` | text | `#45556c` | `#cad5e2` | `--color-hozo-text-muted` |
| `hozo-text-subtle` | text | `#62748e` | `#90a1b9` | `--color-hozo-text-subtle` |

### 角丸と影

| トークン | 種類 | 値 | CSS 変数 |
| --- | --- | --- | --- |
| `hozo-control` | radius | `8px` | `--radius-hozo-control` |
| `hozo-inset` | radius | `4px` | `--radius-hozo-inset` |
| `hozo-panel` | radius | `16px` | `--radius-hozo-panel` |
| `hozo-surface` | radius | `12px` | `--radius-hozo-surface` |
| `hozo-surface` | shadow | `0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)` | `--shadow-hozo-surface` |

## 補助型

- `AccordionItem`: `{ id?: string; header: ReactNode; content: ReactNode; disabled?: boolean }`
- `AlertAction`: `{ label: string; onPress: () => void }`
- `BreadcrumbAncestor`: `{ label: string; href: string; external?: boolean }`
- `CalendarDate`: `{ year: number; month: number; day: number }`
- `CalendarDateTime`: `{ year: number; month: number; day: number; hour: number; minute: number; second?: number }`
- `CalendarDay`: `{ date: CalendarDate; outside: boolean; selected: boolean; rangeStart: boolean; rangeEnd: boolean; inRange: boolean; today: boolean; disabled: boolean; focused: boolean }`
- `CalendarMonth`: `{ year: number; month: number }`
- `CalendarRange`: `{ start: CalendarDate; end: CalendarDate }`
- `CalendarTime`: `{ hour: number; minute: number; second?: number }`
- `CheckboxOption`: `{ id?: string; value: T; label: ReactNode; disabled?: boolean }`
- `CodeBlockHandle`: `{ scrollToLine: (line: number) => void }`
- `CodeClipboard`: `{ writeText: (text: string) => void \| Promise<void> }`
- `CodeDiffHunk`: `{ id: string; header: string; oldStart: number; oldCount: number; newStart: number; newCount: number; lines: readonly CodeDiffLine[] }`
- `CodeDiffLine`: `{ kind: "add" \| "context" \| "del"; text: string; oldLine: number; newLine: number }`
- `CodeLine`: `{ tokens: string \| readonly CodeToken[]; mark?: "del" \| "ins" \| "mark" }`
- `CodeToken`: `{ text: string; color?: string \| Readonly<Record<string, string>>; italic?: boolean; bold?: boolean; underline?: boolean }`
- `ComboboxOption`: `{ value: T; label: string; render?: ReactNode; disabled?: boolean }`
- `Command`: `{ id: string; label: string; group?: string; keywords?: readonly string[]; detail?: string; shortcut?: string; disabled?: boolean; onSelect: () => void }`
- `DataGridColumn`: `{ key: keyof Row & string; header: string; type?: "boolean" \| "number" \| "select" \| "text"; options?: readonly string[]; editable?: boolean; optional?: boolean; align?: "center" \| "end" \| "start"; validate?: (value: DataGridCellValue, row: Row) => string \| null }`
- `DateTimeHalf`: `{ value: CalendarTime; onChange: (time: CalendarTime) => void; min?: CalendarTime; max?: CalendarTime; locale?: string; hour12?: boolean; disabled?: boolean }`
- `FieldControl`: `{ id: string; aria-describedby: string; aria-invalid: boolean; aria-required: boolean }`
- `FileRejection`: `{ file: PickedFile; reason: "too-large" \| "too-many" \| "too-small" \| "type" }`
- `FreeTimeSlot`: `{ resourceId: string; startMin: number; endMin: number }`
- `ImageAnnotationPin`: `{ kind: "pin"; x: number; y: number; id: string; label: string; note?: string; tone?: "accent" \| "danger" \| "neutral" }`
- `ImageAnnotationRect`: `{ kind: "rect"; x: number; y: number; width: number; height: number; id: string; label: string; note?: string; tone?: "accent" \| "danger" \| "neutral" }`
- `ImageSourceObject`: `{ uri?: string; default?: string }`
- `ListboxOption`: `{ id?: string; value: T; label: string; render?: ReactNode; disabled?: boolean }`
- `MenuItem`: `{ label: string; onSelect?: () => void; disabled?: boolean }`
- `NativeSelectOption`: `{ value: string; label: string; disabled?: boolean }`
- `PickedFile`: `{ name: string; size: number; type: string; uri?: string; file?: File }`
- `PressableState`: `{ pressed: boolean; hovered: boolean; focused: boolean }`
- `RadioOption`: `{ id?: string; value: T; label: ReactNode; disabled?: boolean }`
- `RowSelectionBox`: `{ checked: "mixed" \| boolean; disabled: boolean; onCheckedChange: () => void }`
- `ScheduleBooking`: `{ id: string; resourceId: string; title: string; startMin: number; endMin: number; assignee?: string; tone?: "accent" \| "danger" \| "neutral" \| "warn"; detail?: string }`
- `ScheduleResource`: `{ id: string; name: string; subtitle?: string }`
- `SelectGroup`: `{ label: string; options: readonly SelectOption[] }`
- `SelectOption`: `{ value: string; label: string; description?: string; icon?: ReactNode; disabled?: boolean }`
- `Step`: `{ label: string; description?: string; status?: "completed" \| "current" \| "error" \| "upcoming"; disabled?: boolean }`
- `Tab`: `{ label: ReactNode; content: ReactNode; disabled?: boolean }`
- `TableSort`: `{ column: Column; direction: "ascending" \| "descending" }`
- `ToolbarItem`: `{ render: (props: ToolbarItemProps) => ReactNode; disabled?: boolean }`
- `TraceSpan`: `{ id: string; parentId?: string; label: string; startMs: number; durationMs: number; status?: "error" \| "ok" \| "running" \| "warn"; group?: string; detail?: string }`
- `TreeNode`: `{ id: string; label: string; children?: readonly TreeNode[]; disabled?: boolean }`
- `WaveformMarker`: `{ id: string; timeMs: number; label: string; note?: string; tone?: "accent" \| "danger" \| "neutral" \| "warn" }`
- `WaveformTimeRange`: `{ startMs: number; endMs: number }`
- `WindowedTableColumn`: `{ key: Column; header: string; width: number; getText: (row: Row) => string; renderCell?: (text: string, row: Row) => ReactNode; align?: "center" \| "end" \| "start"; sortable?: boolean }`
- `WindowedTableSelection`: `{ label: string; getRowLabel: (row: Row) => string; row: (value: string) => RowSelectionBox; all: RowSelectionBox }`

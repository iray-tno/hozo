---
title: "コンポーネント"
description: "@hozo/ui の導入方法と、アプリのテーマに合わせて各コンポーネントの外観を変更する方法を紹介します。"
sidebar:
  order: 0
  label: "概要"
---

`@hozo/ui` はスタイル設定済みのコンポーネントを**ソースコードの形で配布**しています。`node_modules` の TSX もアプリと同じ Hozo のビルドを通るので、クラスにはアプリのテーマが反映され、CSS はビルド結果に含まれます。ビルド済みのスタイルシートを別途読み込む必要はありません。

```sh
pnpm add @hozo/ui
```

React Native では、アイコンを描く `react-native-svg`（15.9.0 以降）もインストールし、アプリを再ビルドします。Expo では `npx expo install react-native-svg` を実行します。

Hozo がデザイントークンを読み込むスタイルシートで、Tailwind の直後にテーマをインポートします。

```css
@import "tailwindcss";
@import "@hozo/ui/theme.css";
```

このテーマファイルには `bg-hozo-accent` や `rounded-hozo-control` などに使う `@theme` ブロックだけが入っています。インポートの後でトークンを再定義すると、それを参照するすべてのコンポーネントに変更が反映されます。詳しくは[テーマとダークモード](../guides/theming/)を参照してください。

パッケージ内部では拡張子付きでファイルをインポートしています。TypeScript の既定の設定では許可されないため、Vite のテンプレートなどですでに設定されている場合を除き、次の項目を `tsconfig.json` に追加してください。

```json
{ "compilerOptions": { "allowImportingTsExtensions": true } }
```

## ひとつのコンポーネントの外観を変える

変更したい部分だけを `className` で指定します。同じプロパティを指定したクラスは上書きされ、ほかのスタイルはそのまま残ります。

```tsx
<Button className="rounded-full px-8">Save</Button>
```

複数の部品で構成されるコンポーネントには、[Field](./form/) の `labelClassName` のように部品ごとのクラス指定があります。各ページのタイトル下にある「すべてのプロパティ」から確認できます。

無効なボタンの色を変えても、無効であることが見た目から分かるように、状態ごとのスタイルが通常のクラスに優先します。以下は優先度の低い順です。

1. コンポーネントの通常時のスタイル（ライト・ダーク両方）
2. 自分で指定したクラス
3. ホバー中、押下中、フォーカス中、選択中、無効時など、状態に応じたコンポーネントのスタイル
4. `hover:` や `disabled:` などで状態を指定した自分のクラス

例えば背景色を変える場合、ホバー時の色も指定しないと、ポインターを重ねた瞬間にコンポーネント本来の色に戻ります。

```tsx
<Button tone="accent" className="bg-brand hover:bg-brand-strong">
  Save
</Button>
```

テーマの色に[ダークモード用の値](../guides/theming/#独自の色を追加する)を用意しておくと、同じクラスを両方のモードで使えます。

React Native では、コンポーネントに渡すクラスに `dark:` や `md:` のようなダークモードや画面幅に依存する指定を使えません。該当するクラス名はコンソールに表示されます。すべてのコンポーネントをまとめて変更するなら、[テーマのトークン](../guides/theming/)を再定義してください。

## コンポーネント一覧

各ページでは実際に操作できる例と主なプロパティを紹介しています。日本語訳のないページでは英語の本文が表示されます。

### ボタンとメニュー

- [Button](./button/) — 4 種類の配色と 2 種類のサイズから選べるボタン
- [CommandPalette](./command-palette/) — モーダル内で検索できるコマンド一覧
- [ContextMenu](./context-menu/) — 右クリック、Shift+F10、長押しで開くメニュー
- [IconButton](./icon-button/) — アイコンだけのボタン。読み上げ用の名前が必須
- [Menu](./menu/) — ボタンを押すと開くコマンド一覧
- [Toolbar](./toolbar/) — Tab キーでひとまとまりとして移動できる操作ボタンの列

### フォームとテキスト入力

- [FileDropzone](./file-dropzone/) — ファイルをドロップするか、押してファイル選択画面を開く領域
- [Form と Field](./form/) — 送信処理を一元化するフォームと、ラベル付きの入力欄
- [Input](./input/) — ラベル、説明、エラーを Field で関連付けるテキスト入力欄
- [InputGroup](./input-group/) — 枠内に単位、アイコン、ボタンを置ける入力欄
- [NumberInput](./number-input/) — 値を増減するボタン付きの数値入力欄
- [OtpInput](./otp-input/) — ワンタイムコードや暗証番号を桁ごとに区切って表示する単一の入力欄
- [PasswordInput](./password-input/) — 入力内容を表示するボタン付きのパスワード欄
- [SearchInput](./search-input/) — 入力を消去するボタン付きの検索欄
- [TextArea](./text-area/) — 入力に応じて高さが変わる複数行のテキスト欄

### 選択

- [Checkbox](./checkbox/) — 一部だけ選択された状態も表せるチェックボックス
- [CheckboxGroup](./checkbox-group/) — 1 つの質問に対する複数のチェックボックスと全選択用のチェックボックス
- [ColorPicker](./color-picker/) — 色見本、3 本のスライダー、16 進数で色を選ぶツール
- [Combobox](./combobox/) — 入力に合わせて候補を絞り込むテキスト欄
- [Listbox](./listbox/) — 単一選択と複数選択に対応したリスト
- [NativeSelect](./native-select/) — 閉じたときの外観を変更できるプラットフォーム標準の選択欄
- [RadioGroup](./radio-group/) — 複数の候補から 1 つを選ぶラジオボタンのグループ
- [SegmentedControl](./segmented-control/) — 選択肢を帯状に並べたラジオボタンのグループ
- [Select](./select/) — ページのスタイルに合わせた一覧を開き、1 項目を選ぶコントロール
- [Slider](./slider/) — つまみの大きさが 24px のスライダー
- [Switch](./switch/) — オンとオフを切り替えるスイッチ

### 日付と時刻

- [Calendar](./calendar/) — 日付や期間を選択できる月間カレンダー
- [DatePicker](./date-picker/) — カレンダーを開いて日付を選ぶボタン
- [DateRangePicker](./date-range-picker/) — カレンダーを開いて開始日と終了日を選ぶボタン
- [DateTimePicker](./date-time-picker/) — カレンダーと時計で日時を選ぶボタン
- [TimePicker](./time-picker/) — 時と分を入力する欄

### オーバーレイ

- [AlertDialog](./alert-dialog/) — 安全な選択肢にフォーカスを置いて回答を求めるダイアログ
- [BottomSheet](./bottom-sheet/) — 画面下端からドラッグできるモーダルパネル
- [Dialog](./dialog/) — パネルと背景の幕を表示するモーダルダイアログ
- [Drawer](./drawer/) — 画面の端に表示するモーダルパネル
- [Popover](./popover/) — 開いたボタンを基準に配置するパネル
- [Tooltip](./tooltip/) — ホバー時やフォーカス時に表示する短いラベル

### ナビゲーション

- [Breadcrumb](./breadcrumb/) — 上位ページへのリンクと現在のページを示すパンくずリスト
- [Pagination](./pagination/) — 前後のページとページ番号で移動するナビゲーション
- [Stepper](./stepper/) — 複数の手順のうち、どこまで進んだかを示す表示
- [Tabs](./tabs/) — タブと切り替え先のパネル

### 状態とフィードバック

- [Alert](./alert/) — 読み上げの有無を選べる通知
- [Badge](./badge/) — 短いステータスや件数を表示するバッジ
- [Progress](./progress/) — 進捗や処理中であることを示すバー
- [Skeleton](./skeleton/) — 読み込み中にコンテンツの形を示すプレースホルダー
- [Spinner](./spinner/) — 完了時刻が分からない処理で表示する回転リング
- [Toast](./toast/) — 画面の隅に現れ、一定時間で消える短い通知

### レイアウトとコンテンツ

- [Accordion](./accordion/) — 開閉できるセクション
- [AudioWaveform](./audio-waveform/) — 事前計算したピーク値で音声波形を表示し、再生位置の変更、範囲選択、時刻付きマーカーに対応
- [Avatar](./avatar/) — 在席状態を示すドット付きの写真やイニシャル
- [Card](./card/) — 情報をまとめる、影付きまたは平らなカード
- [Carousel](./carousel/) — 前後ボタンやスワイプで 1 枚ずつ切り替えるスライド
- [Chip](./chip/) — オンとオフを切り替えるフィルターや、削除できる項目
- [CodeBlock](./code-block/) — 構文の色分け、行の追加と削除の表示、コピーに対応したコード欄
- [CodeDiff](./code-diff/) — 変更前後の行番号と折りたたみ機能を備え、統合表示と左右比較を切り替えられる差分ビュー
- [DataGrid](./data-grid/) — 型付きセル、入力検証、元に戻す・やり直す操作、TSV のコピーと貼り付けに対応した編集可能な表
- [GanttChart](./gantt-chart/) — 作業を日・週・月の目盛りに並べ、担当者の稼働日に応じた長さのバーで示すガントチャート
- [ImageAnnotator](./image-annotator/) — 画像の相対座標に置いたピンや矩形と、読み上げ可能な注釈一覧を同期するツール
- [Markdown](./markdown/) — エージェントの回答など実行時に届く Markdown を Web と React Native で表示するコンポーネント
- [ResizablePane](./resizable-pane/) — ドラッグ、キーボード、スクリーンリーダーで幅や高さを調整できるペイン
- [ResourceScheduler](./resource-scheduler/) — 予約の重なりを分けて表示し、競合の絞り込みや空き時間の選択ができるスケジューラー
- [Separator](./separator/) — グループを縦または横に区切る 1px の線
- [Stack](./stack/) — 4 段階の間隔を指定して子要素を縦か横に並べるコンテナ
- [Table](./table/) — キャプション、見出しセル、行の区切り線を持つ小さな表
- [TraceWaterfall](./trace-waterfall/) — 階層化したスパンのタイムライン。グループの折りたたみ、エラーの絞り込み、読み上げ用リストとの同期に対応
- [Tree](./tree/) — 展開と折りたたみができる階層リスト
- [WindowedTable](./windowed-table/) — 数百行のデータを扱え、並べ替えと行選択ができる表

## 独自のスタイルで使う

各コンポーネントの土台は、動作だけを提供する [`@hozo/patterns` と `@hozo/form`](../reference/patterns-and-form/) です。外観を一から作るときは、これらを直接使えます。

## プレビューの使い方

各ページでボタンを押したり、文字を入力したり、パネルを開いたりできます。プレビューは `@hozo/ui` のテーマを使い、アプリと同じように OS のライト・ダーク設定に従います。ドキュメントのテーマを切り替えてもプレビューの配色は変わりません。

タイトル下のリンクから [Storybook](../../../storybook/) を開けます。用意されている例に応じて、UI ギャラリー、開いた状態などの表示、元になった `@hozo/patterns` のスタイル適用前の動作を確認できます。

## プレビュー下の React Native 対応状況

コンパイラは、各部品に使われるクラスを `@hozo/patterns` に渡すものまで調べ、React Native に相当する機能がないクラスと理由を示します。例えば `before:` によるマーカー、`backdrop:` による背景、`overflow-y-auto` です。カーソルの形や CSS トランジションはタッチ操作で必要ないため、別に集計します。

TimePicker の `periodClassName` など、React Native 側が受け取っても使用しないクラス指定も表示します。こうした指定は、クラス自体が描画可能でも反映されません。ほかの要素に渡す可能性があるものは集計から除外します。

結果を読むときは、次の点に注意してください。

- **対象はクラスです。** 操作の違いなど、クラスから判断できない点は分かっている範囲で各ページに記載しています。
- **状態によって変わるクラスは判定しません。** `hover:`、`aria-selected:`、`data-[state=open]:` などが効くかどうかは、React Native 側の実装が状態をスタイルに渡すかによって変わります。
- **端末での実行結果ではありません。** 解析にはソースコードを使います。

## Android と iOS のスクリーンショット

画像がある場合は、`main` での直近の実行時に Android エミュレーターと iOS シミュレーターで撮影した結果を、日付とコミットとともに表示します。クラスの解析だけでは分からないレイアウトや表示上の問題も確認できます。デモでエラーが起きた場合はその旨を示し、エラー画面を掲載します。実行がそのページに到達しなかった場合や、画像なしでサイトをビルドした場合は表示されません。

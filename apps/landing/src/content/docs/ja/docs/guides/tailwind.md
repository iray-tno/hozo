---
title: "Tailwind CSS"
description: "Hozo が Tailwind v4 のスタイルシートを読み、ユーティリティを Web のスコープ付き CSS と React Native の StyleSheet に変換する仕組みを説明します。"
sidebar:
  order: 2
---

Hozo がスタイルの記述に主に使うのは Tailwind CSS v4 です。`View`、`Text`、`Pressable`、`Heading` などの基本要素に標準のユーティリティクラスを指定すると、ビルド時に Rust コンパイラが Web ではスコープ付き CSS ルールに、iOS と Android では `StyleSheet` オブジェクトに変換します。

## Tailwind のリゾルバーで `@theme` を読み取る

Tailwind v4 では、`@import`、`@plugin`、カスケードレイヤーと同じ CSS ファイル内に、`@theme { --color-brand: oklch(62% 0.19 258); }` のようにデザイントークンを定義します。正規表現や独自の CSS パーサーで読むと、`@import` が連鎖したり色関数が使われたりしたときに Tailwind との違いが生じます。

そこで `@hozo/tailwind` はビルドごとに一度、入口のスタイルシートを Tailwind 自身のリゾルバーに渡し、値を確定したテーマの一覧をコンパイラに渡します。

```css
/* src/theme.css */
@import "tailwindcss";
@import "@hozo/ui/theme.css";

@theme {
  --color-brand: oklch(62% 0.19 258);
  --radius-control: 10px;
}
```

```ts
// vite.config.ts
import { hozo } from '@hozo/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [hozo({ css: 'src/theme.css' })],
})
```

複数の環境で使うときに重要な点は 3 つあります。

- **色は 3 つの形で返ります。** トークン名、元の `oklch()` 値、あらかじめ計算した代替の 16 進数です。Web の CSS には新しい色表記か CSS 変数への参照を出力します。React Native は `oklch()` を解析できないので、自動的に sRGB に変換した 16 進数が渡ります。
- **余白はスケール上の段階として保持します。** `p-4` は `--spacing` の 4 単位分です。変換時まで段階を保持すれば、テーマの読み込み時に `0.25rem` と固定せずに済み、プロジェクトが `--spacing` を変更すると余白全体が連動します。
- **角丸のトークンは両環境ともコンパイル時に解決します。** `--radius-lg: 10px` で上書きしたり `--radius-control: 10px` を定義したりすると、`rounded-lg`、`rounded-t-lg`、`rounded-control` は Web で `10px`、React Native で `borderRadius: 10` 相当の指定になります。`rounded`、`rounded-none`、`rounded-full` や `rounded-[8px]` などの任意値は元の意味を保ちます。

## Web と React Native のバリアント

Web ではバリアントが CSS セレクターやメディアクエリ（`:hover`、`:focus-visible`、`@media (min-width: 768px)`、`@media (prefers-color-scheme: dark)`）に変換されます。

`dark:` はスタイルシートに独自の `dark` バリアントがなければ OS に従います。テーマ切り替えのあるサイトでは Tailwind の宣言を記述します。Hozo は Tailwind が生成するクラスと同様に、`dark:` と対になる `--dark` トークンをそのセレクターに変換します。

```css
@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));
```

対象の要素を `&` で示すセレクターと、単独のアットルールの両方を読み取れます。React Native は引き続き OS の設定（`useColorScheme()`）に従います。切り替え機能があるアプリでは `Appearance.setColorScheme` で設定します。[テーマとダークモード](../theming/)に両環境での実装例があります。

React Native にはセレクターを評価する仕組みがありません。セレクターの判定に必要な情報を要素、そのプロパティ、周囲の JSX から取得できる場合にバリアントをコンパイルします。

| バリアント | ネイティブでの判定に使う情報 |
| --- | --- |
| `hover:` `active:` `focus:` `focus-visible:` `focus-within:` | `Pressable`、`Button`、`Link`、`TextInput` の状態と、`@hozo/patterns`、`@hozo/form` のウィジェットのスタイルスロット |
| `disabled:` `enabled:`、`aria-*:`、`data-*:` | 同じ要素の `disabled`、`accessibilityState`、`data-*` プロパティ |
| `group-*:` `peer-*:` | 同じコンポーネント内で `group` を付けた操作可能な祖先要素や `peer` を付けた兄弟要素 |
| `first:` `last:` `odd:` `even:` `nth-*:` `empty:` | ビルド時に JSX から読み取る兄弟要素間の位置 |
| `sm:`〜`2xl:`、`min-*:` `max-*:`、`portrait:` `landscape:`、`@md:` などのコンテナクエリ | ウィンドウサイズやコンテナ自身が測ったサイズ |
| `dark:` `motion-safe:` `motion-reduce:` `contrast-more:` `rtl:` など | 実行時に読み取るプラットフォームの設定 |
| `ios:` `android:` `native:` `web:`（Tailwind 標準外） | 実行環境。[プラットフォームごとの書き分け](../platforms/)を参照 |
| `before:` `after:` `marker:` `first-letter:` `backdrop:` | コンパイラが JSX に追加する子要素 |

コンポーネントがウィンドウサイズや設定の変更を監視するのは、その情報を使うバリアントがあるときだけです。`print:`、`visited:`、`forced-colors:` など、環境側に判定手段がない場合はビルド時に報告します。全項目は [RFC 021](https://github.com/iray-tno/hozo/blob/main/docs/rfcs/021-tailwind-variants.md)、判定ルールは[設計判断 003](https://github.com/iray-tno/hozo/blob/main/docs/decisions/003-which-variants-hozo-compiles.md)にあります。

`focus-within:` の状態をコードから知るには、`View` や `Fieldset` などのコンテナに `onFocusWithinChange` を渡します。フォーカスが中に入ると `true`、外に出ると `false` で呼ばれます。内部の入力欄同士を移動しても呼ばれません。React Native では `focus-within:` と同じ範囲のフォーカス可能な子孫要素を調べるため、同じファイルでコンパイルした入力欄を検知できます。

## セーフエリア

ノッチ、ホームインジケーター、ステータスバーは画面の一部を覆います。次のクラスを使うと、どちらの環境でもその下にコンテンツが隠れるのを防げます。

```tsx
<View className="flex-1 px-4 pt-safe pb-safe-or-4" />
```

| クラス | 確保する余白 |
| --- | --- |
| `pt-safe` | 上端の安全領域の幅 |
| `pt-safe-or-4` | 上端の安全領域の幅と `4` の大きい方 |
| `pt-safe-offset-4` | 上端の安全領域の幅に `4` を加えた値 |

- パディング、マージン、位置の指定に対応します。対象は `p` `px` `py` `pt` `pr` `pb` `pl` `ps` `pe` と先頭を `m` にしたもの、`inset` `inset-x` `inset-y` `top` `right` `bottom` `left` `start` `end` です。
- `ps-safe` は行頭側の安全領域です。通常は左、右から左に書くレイアウトでは右です。
- `h-screen-safe`、`min-h-screen-safe`、`max-h-screen-safe` は画面の高さから上下の安全領域を引いた値です。`or` や `offset` は使えません。
- `or` と `offset` の後には余白の段階か、`bottom-safe-or-[12px]` のように長さを指定します。
- 優先順位は元のクラスと同じです。`pt-safe` は `p-4` より、`pt-4` は `p-safe` より優先されます。

これらは Tailwind 標準の `pt-[max(env(safe-area-inset-top),1rem)]` などを短く書くための拡張です。元の指定も使えます。

**React Native** では [`react-native-safe-area-context`](https://github.com/AppAndFlow/react-native-safe-area-context) から安全領域を取得します。Expo Router には導入済みです。ほかのアプリではインストールし、ルートを `<SafeAreaProvider>` で囲んでください。パッケージがないと値はゼロになり、Hozo が警告します。クラスは実行時に組み立てず、コンパイラが読める形で `className` に書く必要があります。

**Web** ではページが画面全体の使用を要求しない限り、ブラウザが返す値はゼロです。

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

## 右から左へのレイアウト

どちらの環境でも、物理的な左右と行の始端・終端を示す論理的な方向は、書字方向にかかわらず Tailwind と同じ意味を持ちます。

- **論理方向のクラスは左右が反転します。** `ps-*`、`pe-*`、`ms-*`、`me-*`、`start-*`、`end-*` は行頭や行末に対応します。右から左に書く場合（RTL）に反転させたい余白に使います。
- **物理方向のクラスは左右が固定です。** `pl-*`、`pr-*`、`ml-*`、`mr-*`、`left-*`、`right-*`、`border-l-*` は RTL でも同じ側に残ります。反転させたくない余白に使います。
- **同じ要素に両方を指定した場合**、`px-8 pl-1`、`ps-8 pl-1` などは Web と同じく Tailwind の順序で解決します。

React Native の左右反転機能（`I18nManager.swapLeftAndRightInRTL`、Android と iOS では既定で有効）では、単純な `paddingLeft` は RTL で右に移ります。この機能によって結果が変わる場所では、Hozo は現在の書字方向に応じて `paddingStart` または `paddingEnd` を出力し、反転設定に左右されないようにします。

- **変換する場合**。片側だけ、または左右に異なる値を指定する物理方向のクラスと、同じ辺を論理方向でも指定している要素の物理方向のクラスすべてが対象です。
- **変換しない場合**。`p-4` や `m-2` など左右が同じ値なら、入れ替えても結果が変わらないため物理方向のままです。

`style` プロパティで直接指定した辺では、Web のインラインスタイルと同じく `style` がクラスより優先されます。`className="px-8" style={{ paddingRight: 99 }}` なら、Yoga 単体ではクラスの `paddingEnd` が優先される場合でも値は 99 です。Hozo は `style` の意味を変えません。左右反転が有効な RTL では、クラスがないときと同様に `paddingRight` は行末側です。行頭や行末を指定したい場合は `paddingStart` や `paddingEnd` を使ってください。

[Android のレイアウト検証](https://github.com/iray-tno/hozo/actions/runs/46758858254)では、左右反転を有効にして両方向の子要素の位置を測りました。デモのテーマで `pl-4` は LTR でも RTL でも左に約 13 dp の余白を作り、`ps-4` は左から右に移りました。直接指定した `paddingRight: 99` は両方向とも `px-8` より優先され、LTR では右、RTL では左に約 99 dp の余白ができました。比較用の React Native 標準の `paddingLeft` は RTL で右に移り、左右反転が有効なことも確認できました。測定したのは Android API 34 エミュレーターのみで、iOS や実機では未測定です。

## React Native に標準ではないレイアウト機能

CSS のレイアウト機能の中には、対応する React Native の `StyleSheet` プロパティがないものがあります。ネイティブ向けの変換では、静的に判断できる対応範囲について `@hozo/primitives/generated/*` の小さな実行時ラッパーを使います。

- **CSS Grid（`grid`、`grid-cols-*`、`col-span-*`、`gap-*`）**。静的な `fr`、`px`、`minmax(px, fr)` のトラックには `HozoGrid` と `HozoGridItem` を使います。
- **コンテナクエリ（`@container`、`@md:...`）**。`HozoContainer` に変換し、`onLayout` でコンテナの幅を測ります。
- **子要素間の余白（`space-x-*`、`space-y-*`、`divide-*`）**。静的な子要素の間にマージンや境界線が必要な場合は専用のヘルパーに変換します。
- **トランジション（`transition-*`、`duration-*`、`ease-*`）**。数値の変形や不透明度には React Native の `Animated` による補間を使います。
- **相対的な文字サイズ（`text-sm`、`text-lg`、`em`、`Heading`、`Small`）**。Hozo が親の文字スタイルを引き継ぎ、CSS と同様に入れ子の `Text` を親に対して相対的に拡大・縮小します。

## React Native でクラスを描画できない場合

`float-left`、`columns-2`、`snap-x` のように React Native に相当する機能がない CSS を使った場合は、次のように扱います。

- **コンパイラの診断**。ネイティブ向けの変換ではクラス名と理由を添えて `WEB_ONLY_PROPERTY_ON_NATIVE` または `CLASS_NOT_DRAWN_ON_NATIVE` を報告します。状態を判定できないバリアントには `NOT_WIRED_ON_NATIVE` を報告します。
- **重大度**。レイアウトが崩れる場合はエラーです。アニメーション対象のない `transition-*` は変更が即座に反映されるだけなので警告です。
- **カーソルは例外**。React Native は `cursor-auto` と `cursor-pointer` に対応します。`cursor-not-allowed` などそれ以外の形状は指での操作には影響しないため、診断を出さずに `auto` に変換します。
- **`/docs/components/` での表示**。`@hozo/ui` の各コンポーネントページではソースに `nativeClassReport` を実行し、React Native で描画できないクラスをプレビューの下に表示します。

## コードからテーマを読み込む

ビルド連携では `@hozo/tailwind` が自動で呼び出されます。バンドラーの外でプロジェクトを調べるツールからは直接呼び出せます。

```ts
import { loadProjectTheme, loadStaticProjectTheme } from '@hozo/tailwind'

// Full Tailwind v4 resolver (used by Vite, Metro, Next, and Storybook integrations)
const theme = await loadProjectTheme(projectRoot, {
  css: 'src/theme.css',
  warn: (message) => console.warn(message),
})

// Read-only structural analysis with content hashes (used by `hozo dry-fit`)
const staticTheme = await loadStaticProjectTheme(projectRoot, 'src/theme.css')
```

`loadStaticProjectTheme` は入口とインポート先の CSS の構造を解析します。`@plugin`、`@config`、リモートのスタイルシートは実行しません。内容のハッシュを記録するので、移行監査では 2 回の実行でテーマの入力が完全に同じだったかを確認できます。

## 実際の出力を確認する

- [スタイルの解決方法](../styles/)では、静的な変換、式の構造を保った `cx` や `cn` の条件分岐、候補を集めたスタイルシートでの実行時解決を説明します。
- [Tailwind の変換](../../../../tailwind/)では、同じコンポーネントの TSX、生成された Web の CSS、React Native の `StyleSheet` を並べて確認できます。
- [適合状況一覧](../../../../conformance/)では、検証対象の各 Tailwind v4 ユーティリティについて、Tailwind 自身のエンジンと React Native のスキーマとの比較結果を最新の集計で確認できます。

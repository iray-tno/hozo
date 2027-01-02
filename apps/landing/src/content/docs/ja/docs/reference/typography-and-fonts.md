---
title: "文字組みとフォント (@hozo/typography)"
description: "文字の意味に応じた書式、読み上げに対応したルビ、相対サイズの継承、静的なフォントマニフェストを扱います。"
sidebar:
  order: 6
---

`@hozo/typography` は Web、iOS、Android で、文字の意味を表す要素、中国語・日本語・韓国語のルビとその読み上げ、フォント登録用の静的マニフェストを提供します。

```tsx
import {
  Code,
  Del,
  Emphasis,
  Heading,
  LineBreak,
  Link,
  Mark,
  NoBreak,
  Paragraph,
  Ruby,
  RubyText,
  Small,
  Strong,
  Sub,
  Sup,
  Text,
  Underline,
} from '@hozo/typography'
```

文字組みのプリミティブはすべて `@hozo/core` からもインポートでき、ビルド時に変換されます。各タグが Web と React Native で何に変換されるかは[プリミティブのリファレンス](../primitives/)を参照してください。

## 読み上げに対応したルビ（`Ruby` と `RubyText`）

Web では `<Ruby>` と `<RubyText>` は標準の `<ruby>` と `<rt>` に変換されます。React Native にはルビの配置機能がないため、Hozo が親文字の上にふりがなを表示します。`<Ruby>` に `accessibilityLabel` を指定すると、VoiceOver と TalkBack は漢字とふりがなを続けて読むことなく、単語を一度だけ読み上げます。

```tsx
<Ruby accessibilityLabel="かんじ">
  漢字<RubyText>かんじ</RubyText>
</Ruby>
```

## 途中で折り返さない文字列（`NoBreak`）

`<NoBreak>` は Web では `<span style={{ whiteSpace: 'nowrap' }}>` に変換されます。React Native では ASCII の空白を Unicode の改行禁止スペース（`\u00A0`）に自動変換します。`100 km/h` や `React Native` のような単位付きの数値や複合語が、行をまたいで分かれるのを防ぎます。

## 改行の扱い

React Native の `Text` は改行文字ごとに改行し、連続した空白も保持します。ブラウザーは既定でどちらも 1 つの空白にまとめます。両者を揃える方法は 2 つあります（[設計判断 016](https://github.com/iray-tno/hozo/blob/main/docs/decisions/016-breaks-and-links-inside-text.md)）。

- **コードで改行を入れる場合**は文中に `<LineBreak />` を置きます。Web では `<br>`、React Native では改行文字になります。コンポーネントなので実行時に組み立てるインラインの子要素にも使えます。
- **データに改行が含まれる場合**は、住所、複数行の入力値の再表示、エージェントの返信などのテキストに `whitespace-pre-wrap` を指定します。Native は元から同じ挙動なので追加のスタイルを出力しません。空白をまとめられない Native では `whitespace-pre-line` は使えません。

どちらも指定しなければ、文字列内の改行は Native では改行、Web では空白になります。

## 日本語の折り返し位置

`。` や `」` などの句読点や閉じ括弧は、どの環境でもクラスを指定せずに行頭を避けられます。`Text` にはさらに 2 つのクラスを指定できます。

```tsx
<Text className="[line-break:strict]">コンピューターセッション</Text>
<Text className="[word-break:auto-phrase]">今日はとても良い天気なので</Text>
```

- **`[line-break:strict]`** は小書きの仮名や長音符 `ー` も行頭に置きません。`loose` と `normal` も指定できます。
- **`[word-break:auto-phrase]`** は「今日は / とても良い / 天気なので」のように文節の境界で折り返します。

Web ではそれぞれ同名の CSS を使います。Android では React Native 0.89 と Android 13 が必要です。文節で折り返すには端末またはアプリの言語が日本語であることも必要です。iOS はどちらにも対応していないため、独自の規則で折り返します。コンパイラは警告を出してビルドを続行します。React Native では `md:` などのバリアントでこれらの指定を切り替えることはできません。

## 文中のリンク

React Native では文中の `Link` はリンクのロールを持つ入れ子の `Text` になります。文と一緒に折り返され、TalkBack と VoiceOver のリンク一覧にも表示されます。入れ子の `Text` にはホバーやフォーカスがないため、`active:` などの状態クラスには通常時のスタイルが適用されます（[設計判断 016](https://github.com/iray-tno/hozo/blob/main/docs/decisions/016-breaks-and-links-inside-text.md)）。

## 静的なフォントマニフェスト（`@hozo/typography/fonts`）

フォントの選択（`fontFamily`）と登録は別々に行います。`@hozo/typography/fonts` ではモジュールのインポート時に副作用を起こさず、使用するフォントを一度だけ宣言できます。そのマニフェストから Web の `@font-face` 用 CSS、コンパイラの診断情報、Expo 設定プラグインのオプション、Bare React Native の登録計画を生成できます。

```ts
// src/fonts.ts
import {
  createFontAvailability,
  createFontFaceCss,
  defineFonts,
  fontFamily,
} from '@hozo/typography/fonts'

export const fonts = defineFonts({
  body: {
    family: 'Inter',
    nativeFamily: { ios: 'InterVariable', android: 'inter' },
    faces: [
      {
        sources: {
          web: [{ url: new URL('./Inter.woff2', import.meta.url).href, format: 'woff2' }],
          ios: './assets/Inter.ttf',
          android: './assets/Inter.ttf',
        },
        weight: '100 900',
      },
    ],
  },
})
```

### ビルドとネイティブプロジェクトへの組み込み

1. **バンドラー連携（Web の CSS とコンパイル時の診断）**
   ```ts
   hozo({
     fontFaceCss: createFontFaceCss(fonts),
     fontAvailability: createFontAvailability(fonts),
   })
   ```
   `fontAvailability` を渡すと、コンパイラはリテラルで指定された管理対象のフォント宣言を検査します。マニフェストにない太さ、スタイル、プラットフォームをコンポーネントが要求すると、`FONT_FAMILY_NOT_REGISTERED` または `FONT_VARIANT_NOT_REGISTERED` を報告します。
2. **Expo（`@hozo/typography/fonts/expo`）** では `app.config.ts` で公式の `expo-font` プラグインに `createExpoFontOptions(fonts)` を渡します。
3. **Bare React Native（`@hozo/typography/fonts/native`）** では `createNativeFontPlan(fonts, 'ios' | 'android')` を呼び出し、ネイティブプロジェクトでリンクする `files` と `families` の定義を確認したり、テストで検証したりできます。
4. **移行監査（`hozo dry-fit`）** では `JSON.stringify(createFontAvailability(fonts))` の結果をファイルに出力し、`--font-availability hozo-font-availability.json` を渡すと、リポジトリ全体で未登録のフォントバリアントを検出できます。

---
title: "テーマとダークモード"
description: "@hozo/ui の配色や角の丸みを変更し、独自の色にダークモード用の値を用意して、表示モードの切り替えを実装します。"
sidebar:
  order: 2.5
---

テーマは、Hozo が読み込むスタイルシート（`css` オプションで指定したファイル）に定義するトークンの集まりです。そこで値を変えると、Web と React Native の両方でそのトークンを使う全コンポーネントに反映されます。

完成した配色から始めたい場合は[テーマギャラリー](../theme-gallery/)をご覧ください。ライトとダークの両方でコントラストを検証済みのテーマを 6 種類から選んでコピーできます。

## `@hozo/ui` の外観を変える

パッケージのテーマをインポートし、その下に独自の値を書きます。

```css title="src/theme.css"
@import "tailwindcss";
@import "@hozo/ui/theme.css";

@theme {
  /* The accent: primary buttons, checked boxes, the selected tab. */
  --color-hozo-accent: var(--color-emerald-700);
  --color-hozo-accent--dark: var(--color-emerald-400);
  --color-hozo-accent-hover: var(--color-emerald-800);
  --color-hozo-accent-hover--dark: var(--color-emerald-300);

  /* Squarer buttons and fields. */
  --radius-hozo-control: 4px;
}
```

各色にはライト用のトークンと、その名前に `--dark` を付けたダーク用のトークンがあります。両方を設定しましょう。ライト用だけを変えるとダークモードでは以前の色が残ります。

アクセントカラーを変更するときは、次のトークンもまとめて調整すると統一感が出ます。

| トークン | 使われる場所 |
| --- | --- |
| `accent`、`accent-hover` | 塗りつぶしたコントロールの通常時とホバー時 |
| `on-accent` | `accent` の背景に載せる文字やアイコン |
| `accent-subtle` | 選択行などに使う薄い背景色 |
| `accent-text` | 文字用のアクセントカラー |
| `focus` | フォーカス中のコントロールを囲むリング |

全トークンは[コンポーネントのプロパティとトークン](../../reference/components/#semantic-tokens-hozouithemecss)で確認できます。既定の配色ではどちらのモードでもテキストのコントラスト比が 4.5:1 以上になるようにしています。独自に設定した色は Hozo が検証しないため、自分で確認してください。

## 独自の色を追加する

自分で定義したトークンも同様に使えます。コンポーネントに `dark:` を書かなくてもダーク用の色に切り替わります。

```css
@theme {
  --color-brand: oklch(62% 0.19 258);
  --color-brand--dark: oklch(78% 0.13 258);
}
```

```tsx
<Text className="text-brand">Light or dark, one class</Text>
```

`--dark` は Hozo 独自の規約です。`@tailwindcss/vite` や `@tailwindcss/postcss` でも一部のクラスをビルドする場合、そちらで生成されたクラスには常にライト用の値が使われます。それらには `dark:` を指定してください。

ダークモードで色以外を変えるには `dark:font-bold` のように Tailwind の `dark:` バリアントを使います。

## ライトとダークを利用者が選べるようにする

既定ではどちらの環境もシステム設定に従います。Web で利用者が選択できるようにするには、切り替えの条件となるセレクターが必要です。同じスタイルシートで Tailwind の `dark` バリアントを宣言します。

```css
@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));
```

この設定により、Hozo は `dark:` とすべての `--dark` トークンに対して、システム設定の代わりにこのセレクターを使います。アプリ側で `data-theme` を設定し、システム設定に従う動作も選択肢の 1 つとして用意します。

```ts title="src/apply-theme.ts"
export type Theme = 'light' | 'dark' | 'system'

export function applyTheme(theme: Theme) {
  const dark =
    theme === 'dark' ||
    (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  const root = document.documentElement
  root.dataset.theme = dark ? 'dark' : 'light'
  // The browser's own parts: scrollbars, and the list of a native select.
  root.style.colorScheme = dark ? 'dark' : 'light'
}
```

React Native ではセレクターは不要です。アプリが明示的に設定を変えるまでシステム設定に従います。

```ts title="src/apply-theme.native.ts"
import { Appearance } from 'react-native'

export type Theme = 'light' | 'dark' | 'system'

export function applyTheme(theme: Theme) {
  Appearance.setColorScheme(theme === 'system' ? 'unspecified' : theme)
}
```

どちらのファイルも同じ関数をエクスポートするので、切り替え用のコントロールは共通にできます。

```tsx title="src/ThemePicker.tsx"
import { SegmentedControl } from '@hozo/ui'
import { useState } from 'react'

import { applyTheme, type Theme } from './apply-theme'

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

export function ThemePicker() {
  const [theme, setTheme] = useState<Theme>('system')
  return (
    <SegmentedControl
      accessibilityLabel="Theme"
      options={THEMES}
      value={theme}
      onValueChange={(next) => {
        setTheme(next)
        applyTheme(next)
      }}
    />
  )
}
```

次の 3 つはアプリで実装してください。

- **選択を記憶する。** Web なら `localStorage` などを使えます。
- **最初の描画前に適用する。** Web ではページの `<head>` に短いインラインスクリプトを置き、`data-theme` を設定します。React が起動してから設定すると、一瞬ライトモードで表示されます。
- **ページを開いたまま設定が変わっても追従する。** Web でシステム設定に従う場合は `matchMedia('(prefers-color-scheme: dark)').addEventListener('change', …)` で変更を検知できます。

## テーマの制約

- **React Native では 1 ビルドにつきライト用とダーク用が 1 テーマずつです。** トークンは具体的な値に変換されます。Web では色が CSS カスタムプロパティとして残るため、自分で CSS を書いてページの一部だけ色を変えることもできます。
- **テーマをコンポーネントのプロパティとして渡すことはできません。** 1 か所だけ変更するには `className` を渡します。[コンポーネント一覧](../../components/)を参照してください。

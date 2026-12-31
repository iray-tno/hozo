---
title: "Astro"
description: "Vite プラグインを使って Astro サイトに Hozo を追加します。"
sidebar:
  order: 4
---

Astro はビルドに Vite を使うため、Hozo との連携には `@hozo/vite` を使います。このドキュメントサイトも Astro と `@hozo/vite` で構築しています。より詳しい構成は [examples/astro-demo](https://github.com/iray-tno/hozo/tree/main/examples/astro-demo) で確認できます。

ここでは Astro の最小構成のテンプレート（`npm create astro@latest -- --template minimal`）から始めます。CI でも配布用のパッケージを使い、この手順でビルドしています。

セットアップの前に、[StackBlitz で完成例を開く](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/astro)と、WebAssembly 版のコンパイラを使ってブラウザで動作を確認できます。

[同じテンプレート](https://github.com/iray-tno/hozo/tree/main/templates/astro)で新しいアプリを作るには、`npm create hozo@latest my-app -- --template astro` を実行します。既存のアプリには、次のパッケージを追加してください。

```sh
npm install --save-dev @hozo/vite @hozo/compiler
npm install @hozo/core @astrojs/react react react-dom
```

```js title="astro.config.mjs"
import react from '@astrojs/react'
import { hozo } from '@hozo/vite'
import { defineConfig } from 'astro/config'

export default defineConfig({
  integrations: [react()],
  vite: {
    // First: Hozo has to see the source as written, before any other
    // plugin transforms it.
    plugins: [hozo({ css: 'src/theme.css' })],
  },
})
```

`css` にはデザイントークンを定義したスタイルシートのパスを指定します。Hozo が直接読み込むので、アプリからインポートする必要はありません。

```css title="src/theme.css"
@import "tailwindcss";

@theme {
  --color-brand: oklch(62% 0.19 258);
}
```

Astro の TypeScript プリセットでは JSX の処理を Astro に任せています。`.tsx` コンポーネントで React を使うことを明示してください。この指定がないと、ビルド時に `React is not defined` というエラーが出ます。

```json title="tsconfig.json"
{
  "extends": "astro/tsconfigs/strict",
  "include": [".astro/types.d.ts", "**/*"],
  "exclude": ["dist"],
  "compilerOptions": { "jsx": "react-jsx", "jsxImportSource": "react" }
}
```

## 最初のコンポーネント

Hozo の基本要素で `.tsx` コンポーネントを作り、`.astro` ページから呼び出します。

```tsx title="src/components/Hello.tsx"
import { Heading, Paragraph, View } from '@hozo/core'

export function Hello() {
  return (
    <View className="gap-2 p-8">
      <Heading level={1} className="text-3xl font-bold text-brand">
        Hello, Hozo
      </Heading>
      <Paragraph>Rendered at build time, with no JavaScript.</Paragraph>
    </View>
  )
}
```

```astro title="src/pages/index.astro"
---
import { Hello } from '../components/Hello'
---

<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Hozo + Astro</title>
  </head>
  <body>
    <Hello />
  </body>
</html>
```

## 覚えておきたい 3 つのこと

- **基本要素は `.tsx` コンポーネントか `.mdx` ページに書きます。** Hozo がコンパイルするのは JSX です。`.astro` テンプレートでは基本要素を使った `.tsx` コンポーネントをインポートして描画します。`.mdx` ページでは基本要素を直接使えます。
- **静的な基本要素だけで作ったコンポーネントは JavaScript を配信しません。** Hozo が HTML と CSS に変換し、Astro がビルド時に描画するので、`client:` ディレクティブは不要です。一方、イベントハンドラーや状態を持つコンポーネントには、ほかの React アイランドと同様に `client:` が必要です。省略すると見た目は表示されてもイベントハンドラーが動きません。
- **`@tailwindcss/vite` と併用する場合は `preflight: false` を指定します。** スタイルシートで Tailwind をインポートしている場合、すでに Preflight が適用されています。重複を防ぐために `hozo({ preflight: false })` と書き、`vite.plugins` では `hozo()` を `tailwindcss()` より前に置きます。

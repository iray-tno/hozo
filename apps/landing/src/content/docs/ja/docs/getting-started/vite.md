---
title: "Vite"
description: "Vite 8 のプロジェクトに Hozo を追加します。"
sidebar:
  order: 1
---

**Vite 8 以上が必要です。** プラグインが使う `transformWithOxc` は Vite 6 と 7 ではエクスポートされません。古いバージョンでは設定の読み込み時に `does not provide an export named 'transformWithOxc'` と表示されますが、エラーには Vite の名前もバージョンも出てきません。

ここでは Vite の React テンプレート（`npm create vite@latest my-app -- --template react-ts`）から始めます。CI でも配布用にパッケージ化したファイルを使い、この手順でビルドしています。

[StackBlitz で完成例を開く](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/vite)と、セットアップ前に動作を確認できます。StackBlitz ではネイティブアドオンを読み込めないため、ブラウザで WebAssembly 版のコンパイラを使います。コンパイル速度はローカルの約半分です。

[同じテンプレート](https://github.com/iray-tno/hozo/tree/main/templates/vite)で新しいアプリを作るには `npm create hozo@latest my-app -- --template vite` を実行します。既存のアプリに追加する場合は、次のパッケージをインストールします。

```sh
npm install --save-dev @hozo/vite @hozo/compiler
npm install @hozo/core
```

React プラグインが変換する前の JSX を Hozo に渡すため、`hozo()` を `react()` より前に置きます。

```ts title="vite.config.ts"
import { hozo } from '@hozo/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // `hozo()` before `react()`: it has to see the original JSX, before
  // the React plugin's transform touches the file.
  plugins: [hozo({ css: 'src/theme.css' }), react()],
})
```

`css` にはデザイントークンを定義したファイルを指定します。Hozo が直接読み込むため、アプリからインポートする必要はありません。自動検出に任せると、テンプレートの `src/index.css` が選ばれます。このファイルには `@import "tailwindcss"` がなく、Tailwind の既定値が使われるので、ここでは明示的に指定します。

```css title="src/theme.css"
@import "tailwindcss";

@theme {
  --color-brand: oklch(62% 0.19 258);
}
```

## 最初のコンポーネント

Hozo の基本要素と Tailwind のクラスでコンポーネントを書きます。ビルド時に HTML 要素とスタイルシートが生成されます。

```tsx title="src/App.tsx"
import { Button, Heading, View } from '@hozo/core'
import { useState } from 'react'

export default function App() {
  const [count, setCount] = useState(0)
  return (
    <View className="gap-4 p-8">
      <Heading level={1} className="text-3xl font-bold text-brand">
        Hello, Hozo
      </Heading>
      <Button
        className="self-start rounded-lg bg-brand px-4 py-2 text-white"
        onPress={() => setCount(count + 1)}
      >
        Pressed {count} times
      </Button>
    </View>
  )
}
```

`npm run dev` を実行して確認しましょう。見出しは `<h1>`、ボタンは `<button>` になり、クラスには通常の CSS が適用されます。

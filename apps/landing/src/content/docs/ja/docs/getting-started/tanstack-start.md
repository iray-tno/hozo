---
title: "TanStack Start"
description: "TanStack Start のアプリに Hozo を追加します。"
sidebar:
  order: 6
---

TanStack Start は Vite でビルドするため、`@hozo/vite` を使います。

セットアップの前に、[StackBlitz で完成例を開く](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/tanstack-start)と、WebAssembly 版のコンパイラを使ってブラウザで動作を確認できます。

[同じテンプレート](https://github.com/iray-tno/hozo/tree/main/templates/tanstack-start)で新しいアプリを作るには、`npm create hozo@latest my-app -- --template tanstack-start` を実行します。既存のアプリには、次のパッケージを追加してください。

```sh
npm install --save-dev @hozo/vite @hozo/compiler
npm install @hozo/core
```

元のソースを読み取れるように、ソースを変換するほかのプラグインより先に `hozo()` を置きます。

```ts
import { hozo } from '@hozo/vite'

export default defineConfig({
  plugins: [hozo({ css: 'src/theme.css' }), tanstackStart(), viteReact(), nitro()],
})
```

## Tailwind を導入済みの場合

TanStack のテンプレートでは `@tailwindcss/vite` を使い、`src/styles/app.css` で Tailwind をインポートしています。`css` にこのファイルを指定し、`hozo()` を `tailwindcss()` より前に置いてください。Tailwind がすでに Preflight を出力するため、Hozo 側では無効にします。

```ts
export default defineConfig({
  plugins: [
    hozo({ css: 'src/styles/app.css', preflight: false }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
    nitro(),
  ],
})
```

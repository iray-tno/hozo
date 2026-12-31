---
title: "Next.js"
description: "Turbopack または webpack を使う Next.js プロジェクトに Hozo を追加します。"
sidebar:
  order: 2
---

Next.js 16 から既定のバンドラーになった Turbopack と、`next build --webpack` の両方に対応しています。

セットアップの前に、[StackBlitz で完成例を開く](https://stackblitz.com/github/iray-tno/hozo/tree/main/templates/next)と、WebAssembly 版のコンパイラを使ってブラウザで動作を確認できます。

[同じテンプレート](https://github.com/iray-tno/hozo/tree/main/templates/next)で新しいアプリを作るには、`npm create hozo@latest my-app -- --template next` を実行します。既存のアプリには、次のパッケージを追加してください。

```sh
npm install --save-dev @hozo/next @hozo/compiler
npm install @hozo/core
```

```ts
// next.config.ts
import { withHozo } from '@hozo/next'

export default withHozo({ /* your Next config */ }, { css: 'src/theme.css' })
```

`create-next-app` が生成する設定ファイルには `const nextConfig = { … }` とそのエクスポートがあります。エクスポートだけを `export default withHozo(nextConfig, { … })` に変更し、ほかの設定はそのまま残します。

## スタイルシートの選び方

自動検出できる場合も `css` を指定してください。`create-next-app` が生成する `app/globals.css` は自動検出の対象ですが、Tailwind を選ばずに作成した場合は `@import "tailwindcss"` がありません。Hozo はこのファイルにテーマが見つからないと Tailwind の既定値でコンパイルします。[Vite ガイド](../vite/)の `src/theme.css` のように、Tailwind をインポートしているファイルを指定しましょう。

## `@hozo/ui` を使う

`@hozo/ui` をインストールし、`withHozo` に渡すスタイルシートで Tailwind のインポートの後に `@import "@hozo/ui/theme.css";` を追加します。`@hozo/ui` などのソース形式で配布される Hozo パッケージは、Next.js の `transpilePackages` に自動で追加されます。TypeScript が拡張子付きのインポートを解決できるように、`tsconfig.json` で `compilerOptions.allowImportingTsExtensions` を `true` にします。

操作を受け付ける UI を `@hozo/ui` からインポートするときは、`'use client'` を書いたコンポーネントを使ってください。そのコンポーネントはサーバー側のページやレイアウトからも描画できます。

## Tailwind を導入済みの場合

プロジェクトの作成時に Tailwind を選んだ場合は、`app/globals.css` がすでに Tailwind をインポートし、`@tailwindcss/postcss` が Preflight を出力します。このスタイルシートを指定し、Preflight が重複しないよう Hozo 側で無効にします。

```ts
export default withHozo(nextConfig, { css: 'app/globals.css', preflight: false })
```

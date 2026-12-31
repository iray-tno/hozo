---
title: "Storybook"
description: "アドオンを 1 つ追加して Storybook で Hozo を使います。"
sidebar:
  order: 5
---

アドオンを追加するだけで使えます。内部で `@hozo/vite` を使うため、**Vite 8 以上**が必要です。

```sh
npm install --save-dev @hozo/storybook
```

```ts
// .storybook/main.ts
export default {
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.stories.tsx'],
  addons: ['@hozo/storybook'],
}
```

**Vite プロジェクトですでに `hozo()` を使っている場合、アドオンは不要です。** Storybook の Vite ビルダーはプラグインを含めて `vite.config` を読み込むので、同じオプションで Hozo が動作します。アドオンは既存の `hozo()` を検出すると処理をスキップします。

専用の Vite 設定を持たない Storybook ではアドオンを使ってください。オプションを指定する場合は `{ name: '@hozo/storybook', options: { css: 'src/theme.css' } }` と書きます。

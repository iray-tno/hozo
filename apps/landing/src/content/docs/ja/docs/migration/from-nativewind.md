---
title: "NativeWind からの移行"
description: "Expo や React Native のアプリで設定、テーマ、一部のクラスを変更して NativeWind から移行します。"
sidebar:
  order: 1
  label: "NativeWind からの移行"
---

画面はそのまま使えます。Hozo は React Native のコンポーネントに付けた同じ `className` を読み、ほとんどの Tailwind クラスは同じ意味で動作します。主に変わるのは設定です。

スタイルをビルド時に決定でき、Web では自作コンポーネントの周りに `react-native-web` を挟まず HTML と CSS を出力できます。`@hozo/ui` は両環境向けのコンポーネントを提供します。

## 移行前の確認

- **React Native 0.87 以降**（Expo SDK 58）が必要です。NativeWind 4 のプロジェクトで古いバージョンを使っている場合は NativeWind を残したまま先に更新します。
- **Tailwind 4** を使います。NativeWind 4 が使う Tailwind 3 は JavaScript ファイルで設定しますが、Hozo は CSS から読み取ります。

## 1. 設定を変更する

```sh
npm uninstall nativewind
npm install @hozo/core @hozo/rn-compat
npm install --save-dev @hozo/metro @hozo/compiler tailwindcss@4
```

`metro.config.js` の `withNativeWind` を `withHozo` に置き換えます。

```js title="metro.config.js"
const { getDefaultConfig } = require('expo/metro-config')
const { withHozo } = require('@hozo/metro/config')

module.exports = withHozo(getDefaultConfig(__dirname), {
  css: 'global.css',
  unloweredReactNativeJsx: 'warn',
})
```

最後のオプションにより Web ビルドで `TouchableOpacity` なども HTML に変換します。省くと `className` を無視する `react-native-web` 版が残ります。

`babel.config.js` から `nativewind/babel` と `jsxImportSource` オプションを取り除きます。

```js title="babel.config.js"
module.exports = {
  presets: ['babel-preset-expo'],
}
```

続いて `nativewind-env.d.ts` とレイアウト内の `import '../global.css'` を削除します。CSS ファイルは Hozo が直接読みます。

## 2. テーマを CSS に移す

`tailwind.config.js` の内容をスタイルシートに移すと、元の JavaScript ファイルは削除できます。

```css title="global.css"
@import "tailwindcss";

@theme {
  --color-brand: #4f46e5;
  --radius-card: 20px;
}
```

shadcn/ui などで色を `:root` と `.dark` の変数にしている場合はそのまま残し、[移行ガイド](../from-shadcn/)のようにテーマから参照します。これが NativeWind の `vars()` に代わります。

`npx expo start --clear` でキャッシュを消して Metro を起動し、各画面を確認してください。

## 3. 型を修正する

NativeWind は React Native 自体の型に `className` を追加していました。移行後はその型を持つ `@hozo/core` からコンポーネントを取得します。

```tsx
import { Image, Pressable, ScrollView, Text, TextInput, View } from '@hozo/core'
```

端末では同じコンポーネントになります。`TouchableOpacity` の代わりに `Pressable` と `active:opacity-80` を使います。

## 書き方の違い

| NativeWind | Hozo |
| --- | --- |
| `border-hairline`、`elevation-4` | `border`、`shadow-md` |
| `nativewind` の `useColorScheme()` | `react-native` の `useColorScheme()`。設定には `Appearance.setColorScheme()` を使います。[テーマとダークモード](../../guides/theming/)を参照してください。 |
| `cssInterop`、`remapProps` | 該当機能はありません。他のライブラリのコンポーネントに `style` を渡すか、クラスを指定した `View` で囲みます。 |

`ios:`、`android:`、`native:`、`web:` は NativeWind と同様に使えます。[環境別のコード](../../guides/platforms/)を参照してください。`p-safe`、`pt-safe-or-4`、`pt-safe-offset-4` などの[セーフエリアクラス](../../guides/tailwind/#セーフエリア)も同様です。ただし右から左に書く場合、`ps-safe` は行頭側の右の余白を使います。NativeWind では左のままです。

`border-hairline` と `elevation-4` について Hozo は警告しないので、プロジェクト内を検索してください。

## 移行時に出る警告

NativeWind でよく使うオブジェクトに格納したクラスは実行時に検索されます。クラス自体は使えますが、内部の `active:` や `md:` は効かず、`DYNAMIC_CLASS_NAME_NOT_RESOLVED` が出ます。

```tsx
const styles = { button: 'rounded-xl bg-brand p-4 active:opacity-80' }

<Pressable className={styles.button} />
```

クラスを `className` に直接書くか、専用の定数にします。

```tsx
const button = 'rounded-xl bg-brand p-4 active:opacity-80'

<Pressable className={button} />
```

ほかの規則は[スタイルの解決方法](../../guides/styles/)を参照してください。プロジェクト全体の該当箇所は [`hozo dry-fit`](../migration-audit/) で一覧にできます。

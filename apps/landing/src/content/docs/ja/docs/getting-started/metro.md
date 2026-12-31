---
title: "Metro (React Native, Expo)"
description: "React Native や Expo のアプリに Hozo を追加します。"
sidebar:
  order: 3
---

**新しいアプリを作る場合**は Expo テンプレートを使ってください。iOS、Android、Web で動作し、Expo Router、フォーム、ダークモード、テストの設定が済んでいます。

```sh
npm create hozo@latest my-app -- --template expo
cd my-app
npm start
```

既存のアプリに追加する場合は、次のパッケージをインストールします。

```sh
npm install --save-dev @hozo/metro @hozo/compiler
npm install @hozo/core
```

React Native CLI を使っている場合の `metro.config.js` は次のようになります。

```js
// metro.config.js
const { getDefaultConfig } = require('@react-native/metro-config')
const { withHozo } = require('@hozo/metro/config')

// Exported as a promise, which Metro awaits: the project-wide candidate
// module has to be generated before the bundle starts.
module.exports = withHozo(getDefaultConfig(__dirname), { css: 'src/theme.css' })
```

**Expo の初期テンプレートには `metro.config.js` がありません。** ファイルを作るまでは Expo の既定の設定が使われます。Expo を使っている場合は、上の例の代わりに `expo/metro-config` を使って次のファイルを作ります。

```js
// metro.config.js
const { getDefaultConfig } = require('expo/metro-config')
const { withHozo } = require('@hozo/metro/config')

module.exports = withHozo(getDefaultConfig(__dirname), { css: 'src/theme.css' })
```

この設定だけで iOS、Android、Web に対応できます。`expo export --platform web` と開発サーバーの Web 表示では、Hozo が DOM 要素と CSS に変換し、Expo がページに CSS を組み込みます。Expo Router が使うため、`react-native-web` はインストールしたままにしてください。

React Native CLI のテンプレートが `mergeConfig(getDefaultConfig(__dirname), config)` をエクスポートしている場合は、その式全体を `withHozo(…)` で囲みます。

## スタイルシート

デザイントークンを `src/theme.css` に定義します。Hozo が直接読み込むため、アプリからインポートする必要はありません。Expo のテンプレートに含まれる Web 用の `src/global.css` には Tailwind が入っていないので、新しいファイルを作成します。

```css title="src/theme.css"
@import "tailwindcss";

@theme {
  --color-brand: oklch(62% 0.19 258);
}
```

`@hozo/ui` を使う場合は、[コンポーネント](../../components/)を参照してテーマのインポートと TypeScript の設定を追加してください。

## Android で React Native 0.87 を使う場合

**Android では `androidx.collection` のバージョンを固定してください。** React Native 0.87 のアプリ全般で起こり得る問題です。このバージョンは Android のビューの登録に `androidx.collection` の `MutableIntObjectMap` を使います。依存関係の解決で選ばれる 1.4.0〜1.4.2 では、削除が続くと、削除していないビューの登録まで失われることがあります。

その結果、テキストが更新されなくなったり、ボタンが反応しなくなったりして、logcat に `Unable to find viewState for tag N` と出ます。`examples/native-demo` では次の修正版に固定するまで、約半数の実行でこの問題が起きていました。

```groovy
// android/app/build.gradle
dependencies {
    implementation("androidx.collection:collection:1.4.4")
}
```

React Native 0.88 は 1.4.4 を採用しているため（[reactwg/react-native-releases#1426](https://github.com/reactwg/react-native-releases/issues/1426)）、この固定が必要なのは 0.87 だけです。

次は [iOS と Android で売上ダッシュボードを作る](../../tutorial-native/)に進みましょう。

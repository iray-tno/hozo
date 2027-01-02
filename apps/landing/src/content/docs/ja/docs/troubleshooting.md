---
title: "トラブルシューティング"
description: "ビルドエラー、Android の表示や操作、クラスが効かない場合の原因と対処方法をまとめます。"
---

## `does not provide an export named 'transformWithOxc'`

Vite 6 または 7 を使用しています。`@hozo/vite` とそれを使う `@hozo/storybook` には **Vite 8 以降**が必要です。[Vite](../getting-started/vite/) を参照してください。

## Android の React Native 0.87 で文字が更新されない、ボタンが反応しなくなる

Logcat に `Unable to find viewState for tag N` と表示されます。React Native 0.87 が解決する androidx.collection 1.4.0～1.4.2 で項目が消えることが原因です。`androidx.collection:collection:1.4.4` に固定してください。[Metro](../getting-started/metro/) を参照してください。

## `@hozo/ui` にスタイルが付かない

コンソールに `@hozo/ui: no Hozo build compiled this package` と出る場合、ソースで配布されたパッケージが Hozo のビルド連携を通らずにバンドルされ、外観だけが適用されていません。[はじめに](../getting-started/)に従い、使用するバンドラーの連携機能を追加してください。

メッセージが出ない場合は Hozo が読むスタイルシートに `@import "@hozo/ui/theme.css"` があるか確認します。[コンポーネント](../components/)を参照してください。

## 子要素が横並びにならず縦に並ぶ

`className="flex"` だけでは横並びになりません。Hozo のコンテナは React Native に合わせて既定で縦方向です。`flex-row` を指定します。コンパイラは `FLEX_DIRECTION_UNSAID` で警告します。[レイアウト](../guides/layout/)を参照してください。

## React Native で `cn()` 経由の `hover:`、`active:`、`disabled:` が効かない

`className` で呼ぶヘルパーが `clsx`、`classnames`、`cx`、`twMerge` を包む場合、定義元のファイルまでたどって読みます。shadcn/ui の `cn` も対象です。結合処理の規則をビルド時に検証でき、候補となるクラストークンがすべて既知で対応済みの場合だけコンパイルします。呼び出し側の `className` を解析できない場合、結合全体が実行時に残ります。候補マップにクラスがあり、コンポーネントが必要な状態を渡しているか確認します。例えば `Pressable` は自身のホバー状態を解決処理に渡します。バンドラーが解決できない別名の先にあるヘルパーも `classHelpers` で宣言しなければ実行時に処理します。独自設定の `extendTailwindMerge` や `createTailwindMerge` は宣言だけでは競合規則を確認できないため実行時に残ります。[スタイルの解決方法](../guides/styles/)を参照してください。

## 実行時に組み立てたクラス名にスタイルが付かない

`` `bg-${color}-500` `` では完全な名前がソースに現れず、ビルドがルールを生成できません。色からクラスへの対応表など、ビルドが読める場所に完全な名前を書きます。

React Native の開発ビルドでは、実行時に受け取って候補マップにないクラスごとに一度だけ `` `bg-foo-500` is not in this app's class map `` と警告します。`js-row` など要素の目印に使う名前はスタイルの指定ではありません。`markerClasses` に名前そのものか、末尾に `*` を付けた接頭辞で登録します。

```js
withHozo(config, { markerClasses: ['card-title', 'js-*'] })
```

Tailwind の `group` と `peer` は登録不要です。

## その他の問題

プロジェクト全体を監査し、ファイル、行、コード付きの指摘を確認します。

```sh
npx @hozo/cli dry-fit . --format json
```

[ビルド、CI、エージェントでの診断](../guides/diagnostics/)を参照してください。解決しない場合は [Issue を作成](https://github.com/iray-tno/hozo/issues/new)してください。

---
title: "レイアウトの基本：ボックスは縦に並ぶ"
description: "flex だけでは横並びにならない理由と、並び方向の指定方法を説明します。"
sidebar:
  order: 4
---

Web 開発の経験があると戸惑いやすいのが、子要素の並び方向です。ブラウザでは `<div>` に `display: flex` を指定すると、CSS の初期値に従って子要素は**横**に並びます。Hozo のボックスは React Native では `View` に変換され、既定の並び方向は**縦**です。Web でもこの挙動に合わせています。`react-native-web` も同じ方針で、`<div>` のほか `<nav>` や `<section>` にも適用しています。

```tsx
<View className="flex items-center justify-between">   // a column, on both platforms
<View className="flex-row items-center justify-between">  // a row
```

ボックスはすでに flex コンテナなので `className="flex"` は不要です。横並びを意図して書いた場合は、期待した表示にもなりません。そこでコンパイラは `FLEX_DIRECTION_UNSAID` を報告します。横並びなら `flex-row`、縦並びを明示するなら `flex-col` に置き換えます。既定の縦並びでよければ `flex` を削除できます。

バリアントの中でも方向を指定したことになるので、`flex md:flex-row` には警告が出ません。

例外は `Button` と `Link` です。Web ではブラウザ標準の `<button>` と `<a>` になり、方向を指定せずに `flex` や `inline-flex` を使うと横並びになります。React Native でもこの挙動に合わせています。たとえば `<Button className="inline-flex items-center gap-2">` なら、どちらの環境でもアイコンとラベルが横に並びます。`Pressable` はボックスなので縦並びです。

このルールは、React Native の `View` になるすべての基本要素に適用されます。対象は `View`、`Section`、`Article`、`Nav`、`Main`、`Header`、`Footer`、`Aside`、`Search`、`Figure`、`Address`、`Fieldset`、`List`、`ListItem` と、説明リストの用語と説明を表す 2 要素です。`Text` は React Native の `Text` になり、Web では CSS の既定値を保つため、この警告は出ません。

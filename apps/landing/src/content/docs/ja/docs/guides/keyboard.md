---
title: "入力欄をキーボードの上に表示する"
description: "iOS と Android でキーボードに隠れる範囲と、Hozo が自動で調整する部分、ページ側で必要な対策を説明します。"
sidebar:
  order: 4.9
---

iOS と Android の画面キーボードはアプリの手前に表示されます。ページの下にある入力欄は、位置を調整しない限りキーボードの後ろに隠れます。

| 入力欄の場所 | 対応方法 |
| --- | --- |
| `Dialog`、`AlertDialog`、`BottomSheet`、`Drawer` の中 | パネルが自動で領域を確保するので設定不要 |
| 通常のページ | ページを `KeyboardAvoidingView` で囲む |
| スクロールできるページ | `ScrollView` を `KeyboardAvoidingView` で囲む |

`ScrollView` だけでは、どちらの OS でも入力欄がキーボードの後ろに隠れたままでした。

## ページにキーボード用の空間を確保する

`KeyboardAvoidingView` は React Native のコンポーネントなので、React Native だけが読み込むファイルで使います。

```tsx
// keyboard-page.native.tsx
import type { ReactNode } from 'react'
import { KeyboardAvoidingView } from 'react-native'

export function KeyboardPage({ children, top = 0 }: { children: ReactNode; top?: number }) {
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={top} style={{ flex: 1 }}>
      {children}
    </KeyboardAvoidingView>
  )
}
```

Web 用には、同じ名前のファイルに通常の `View` を使った実装を用意します。

```tsx
// keyboard-page.tsx
import { View } from '@hozo/core'
import type { ReactNode } from 'react'

export function KeyboardPage({ children }: { children: ReactNode; top?: number }) {
  return <View className="flex-1">{children}</View>
}
```

iOS と Android 専用のアプリなら最初のファイルだけで十分です。

## スクロールできるフォーム

```tsx
<KeyboardPage>
  <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
    <SignUpForm />
  </ScrollView>
</KeyboardPage>
```

入力中の欄がキーボードのすぐ上に来るようにスクロールします。その下にあるボタンなどには、さらにスクロールすると届きます。

`keyboardShouldPersistTaps="handled"` を指定すると、ボタンを 1 回タップするだけで操作できます。指定しない場合、最初のタップではキーボードが閉じるだけです。

`automaticallyAdjustKeyboardInsets` は指定しないでください。Android では効果がなく、iOS では `KeyboardAvoidingView` が確保した余白にさらに余白が加わります。

## ナビゲーションヘッダーがある場合

`KeyboardAvoidingView` が把握できるのは親要素内での位置です。ナビゲーターがページの上にヘッダーを描画する場合は、ステータスバーを含め、画面の上端からページの開始位置までの距離を渡します。

```tsx
<KeyboardPage top={headerHeight}>…</KeyboardPage>
```

この距離は `useHeaderHeight()` で取得できます。React Navigation では `@react-navigation/elements`、Expo Router 58 では `expo-router/react-navigation` からインポートします。値が小さすぎると差分だけページ下部が隠れ、大きすぎるとキーボードの上に隙間ができます。`KeyboardPage` と同じ親の下に自分でヘッダーを配置する場合は `top` は不要です。

## シートやドロワーの中で使う場合

`BottomSheet` と `Drawer` はキーボードの上に移動しますが、パネル自体はスクロールしません。残りの領域に内容が収まらない可能性がある場合は、パネル内に `ScrollView` を置いてください。`@hozo/ui` の [`Dialog`](../../components/dialog/) は標準でスクロールできます。

## 測定結果

画面下部に入力欄とその下にボタンを置き、キーボードを表示しました。表の数値はキーボードに隠れた高さをポイントで示します。どちらも高さは 48 ポイントなので、48 以上なら全体が隠れています。

| 構成 | iOS の入力欄 | iOS のボタン | Android の入力欄 | Android のボタン |
| --- | --- | --- | --- | --- |
| 通常のページ | 216 | 276 | 216 | 276 |
| `KeyboardAvoidingView` 内のページ | 0 | 0 | 0 | 0 |
| `ScrollView` | 160 | 220 | 160 | 220 |
| `KeyboardAvoidingView` 内の `ScrollView` | 2 | 62 | 0 | 60 |
| `BottomSheet`、`Drawer`、または背の高い `Dialog` | 0 | 0 | 0 | 0 |

2 ポイントは入力欄の下枠に当たります。この行のボタンはスクロールすると操作できます。

React Native 0.89 を使い、iOS 18.5 の iPhone 16 シミュレーターと、画面の端までアプリを描画する Android 16 エミュレーターで測定しました。実機、横向きの画面、古いバージョンの Android は未測定です。

## 関連ページ

- [フォームの作り方](../forms/)ではラベル、エラー、送信を扱います。
- [BottomSheet](../../components/bottom-sheet/)、[Dialog](../../components/dialog/)、[Drawer](../../components/drawer/) も参照してください。

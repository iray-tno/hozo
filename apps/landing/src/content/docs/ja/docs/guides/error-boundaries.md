---
title: "エラーバウンダリ"
description: "描画中のエラーを捕捉し、アプリに合った代替画面を表示して、報告を 1 か所にまとめます。"
sidebar:
  order: 7
---

`ErrorBoundary` は内側のコンポーネントを描画中に発生したエラーを捕捉し、画面が真っ白になるのを防いで代替表示に切り替えます。Web と React Native で同じように動作します。

```tsx
import { ErrorBoundary } from '@hozo/ui'

export function Root() {
  return (
    <ErrorBoundary onError={report}>
      <App />
    </ErrorBoundary>
  )
}
```

`@hozo/ui` を使う場合、`fallback` を省略すると `ErrorFallback` が表示されます。アプリのテーマトークンを使い、「Something went wrong」というメッセージと「Try again」ボタンを表示します。表示時にはスクリーンリーダーが読み上げます。

`@hozo/ui` を使わない場合は `@hozo/core` から `ErrorBoundary` をインポートします。既定ではテーマを使わない簡素な表示になるので、独自の表示にするには `fallback` を渡します。

## 個別に失敗する可能性のある部分を囲む

ルートにバウンダリを置くと画面全体が真っ白になるのを防げます。さらに小さな単位で囲むと、1 か所のエラーでページ全体が使えなくなるのを防げます。どちらの場合も置き換える領域に収まるように代替表示を用意しましょう。

```tsx
<ErrorBoundary>
  <RevenueChart />
</ErrorBoundary>
```

## 独自の代替表示

エラーの後に何をすればよいかはアプリによって異なります。`ErrorFallback` をもとに必要な箇所を変更しましょう。

```tsx
import { Button, ErrorBoundary, ErrorFallback } from '@hozo/ui'

<ErrorBoundary
  fallback={(props) => (
    <ErrorFallback
      {...props}
      title="This page could not be shown"
      actions={<Button href="/">Go home</Button>}
    />
  )}
>
  <Page />
</ErrorBoundary>
```

`title`、`message`、`retryLabel` で文言を変更し、`actions` で「Try again」の後に操作を追加できます。`details` は発生したエラーを表示するので、社内ツールなどに便利です。既定の文言は Hozo のメッセージ（`hozo.errorBoundary.title`、`.message`、`.retry`）なので、[Hozo の国際化機能](../../reference/behaviors/)を通じて翻訳できます。

自分で描画した任意の内容も使えます。`fallback` には要素、または `{ error, reset }` を受け取る関数を渡します。

## エラーを報告する

`onError` は自身のバウンダリに加え、**内側のどのバウンダリが捕捉したエラーでも**呼び出されます。バウンダリがいくつあっても、ルートに 1 つ報告処理を置けば十分です。

```tsx
// Sentry
import * as Sentry from '@sentry/react'

<ErrorBoundary
  onError={(error, info) =>
    Sentry.captureException(error, { contexts: { react: { componentStack: info.componentStack } } })
  }
>
```

```tsx
// Firebase Crashlytics, React Native
import { getCrashlytics, log, recordError } from '@react-native-firebase/crashlytics'

<ErrorBoundary
  onError={(error, info) => {
    const crashlytics = getCrashlytics()
    log(crashlytics, info.componentStack ?? '')
    recordError(crashlytics, error instanceof Error ? error : new Error(String(error)))
  }}
>
```

捕捉したエラーはグローバルハンドラー（`window.onerror`、`ErrorUtils`）には届かないので、`onError` で報告します。報告処理自体が例外を投げた場合はログに記録され、代替表示はそのまま残ります。

## エラーから復帰する

- 代替表示に渡される **`reset`** は子要素を再描画します。「Try again」が呼び出すのはこの関数です。
- **`resetKeys`** を指定すると、いずれかのキーが変化したときにエラーを捕捉したバウンダリがリセットされます。たとえばルートを指定すれば、問題のあるページから移動すると復帰できます。

  ```tsx
  <ErrorBoundary resetKeys={[pathname]}>
  ```

- **`onReset`** はどちらの場合にも呼び出され、`reason: 'reset' | 'keys'` で理由が伝わります。

## 代替表示でもエラーが起きた場合

描画に使うテーマ自体に問題があるなど、代替表示も例外を投げる場合、バウンダリは最小限の表示に切り替えてそのエラーも報告します。この表示には Hozo のコードを使わず、プラットフォーム標準の機能だけで画面が真っ白になるのを防ぎます。通常はほとんど目にすることはありません。

Hozo の国際化機能が使えないため、既定の文言は英語です。翻訳するには `labels` を渡します。スタックトレースを表示するには `details` を渡してください。既定では開発中だけ表示されます。

## バウンダリで捕捉できないエラー

バウンダリは、配下で React が描画しているときやライフサイクルメソッド、コンストラクターで発生したエラーを捕捉します。次のエラーは対象外です。

- **React の描画開始前にモジュールを読み込むときのエラー。** Web では `index.html` に短いメッセージを置き、アプリのマウント後に取り除きます。React Native ではプラットフォームのクラッシュ画面が表示され、`ErrorUtils.setGlobalHandler` で報告できます。
- **イベントハンドラーや非同期処理のエラー。** 発生箇所で処理してください。残ったエラーを報告するには、Web では `window.addEventListener('error')` と `'unhandledrejection'`、React Native ではグローバルハンドラーを使います。
- **サーバーでの描画中のエラー。**

設計の背景は[設計判断 017](https://github.com/iray-tno/hozo/blob/main/docs/decisions/017-error-boundary.md)にあります。

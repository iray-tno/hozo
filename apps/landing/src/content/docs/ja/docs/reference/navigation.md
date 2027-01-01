---
title: "ナビゲーションとディープリンク (@hozo/navigation)"
description: "ルーターの接続、型付きの移動先、ディープリンクの受信、Universal Links と App Links の検証用ファイルの生成について説明します。"
sidebar:
  order: 5
---

`@hozo/navigation` は移動先を持つ Hozo のプリミティブ（`Link`、`Button href`、`Pressable href`、`Svg.Link`、`Canvas.* href`）をフレームワークのルーターに接続します。Web では実際の `<a href>` 要素を維持します。

```tsx
import { NavigationProvider } from '@hozo/navigation'

export function App({ children }: { children: React.ReactNode }) {
  const router = useYourRouter()
  return (
    <NavigationProvider onNavigate={(href) => router.push(href)}>
      {children}
    </NavigationProvider>
  )
}
```

## フレームワーク別のルーターアダプター

専用のサブパスからインポートしたアダプターは、必要な構造を持つルーターをそのまま受け取ります。ルーターのパッケージが二重にバンドルされることはありません。

- **Next.js App Router（`@hozo/navigation/next`）** は `NextNavigationProvider`
- **Expo Router（`@hozo/navigation/expo-router`）** は `ExpoRouterNavigationProvider`
- **TanStack Router / Start（`@hozo/navigation/tanstack-router`）** は `TanStackNavigationProvider`

相対パスの移動はプロバイダーが処理します。外部 URL、`mailto:`、ダウンロード、Ctrl／Command キーや Shift キーを押しながらのクリック、中央ボタンのクリックはブラウザー標準の動作を保ちます。自分のドメインを指すユニバーサルリンクをアプリで処理する場合は `shouldHandle` を渡します。

### パンくずリスト

アプリ内での現在地を示すには `@hozo/semantics` または `@hozo/core` の `Breadcrumb` を使います。URL の各部分がページや表示名に対応するとは限らないため、階層を明示的に渡します。

```tsx
import { Breadcrumb } from '@hozo/semantics'

export function ProductTrail() {
  return (
    <Breadcrumb
      ancestors={[
        { label: 'Home', href: '/' },
        { label: 'Products', href: '/products' },
      ]}
      current="Tea kettle"
    />
  )
}
```

親階層のリンクには `Link` と同じアダプターを使い、現在のページはテキストで表示します。画面が狭い場合は親リンクをすべて残したまま折り返します。区切りは装飾です。ランドマークの名前は `accessibilityLabel` で指定するか、`hozo.breadcrumb.label` で翻訳できます。Native では現在のページの読み上げに `hozo.breadcrumb.current` を使います。外枠は `style` で調整するか、スタイルを指定した `View` に入れます。

Hozo UI のテーマカラーを使う場合は[スタイル付きの Breadcrumb の例](../../components/breadcrumb/)を参照し、`@hozo/ui` からインポートしてください。

### `replace` と `prefetch`

- **`replace`** を指定した `<Button href="/signed-in" replace>` は Next.js と Expo Router では `router.replace`、TanStack Router では `navigate({ to, replace: true })` に対応します。
- **`prefetch`** を指定した `<Pressable href="/products/42" prefetch>` は移動の意図を検出すると一度だけ `onPrefetch` を呼びます。Web ではホバーまたはキーボードフォーカス、React Native では `onPressIn` がきっかけになります。

## 移動先の型チェック

`Link`、`Button`、`Pressable` の移動先をコンパイル時に検査するには、ルーターが生成したルートのユニオン型から型付きプリミティブを作ります。

```tsx
// Expo Router
import { createExpoRouterNavigationPrimitives } from '@hozo/navigation/expo-router/typed'
import { type Href, Link as ExpoLink } from 'expo-router'

const Typed = createExpoRouterNavigationPrimitives<Href>(ExpoLink.resolveHref)

<Typed.Link href="/settings">Settings</Typed.Link>
<Typed.Button href={{ pathname: '/posts/[postId]', params: { postId: '42' } }}>
  Open post
</Typed.Button>
```

```tsx
// TanStack Router
import { createTanStackNavigationPrimitives } from '@hozo/navigation/tanstack-router/typed'

const Typed = createTanStackNavigationPrimitives(router)

<Typed.Link href={{ to: '/posts/$postId', params: { postId: '42' } }}>
  Open post
</Typed.Link>
```

外部 URL は `external` で明示します。CMS から動的に受け取る文字列は `@hozo/navigation/typed` の `untypedHref(url)` で明示的に型チェックから外せます。

## ディープリンクの受信（`useDeepLink`）

`useDeepLink` はコールドスタート時の URL と起動後に届くリンクを共通の `{ url, path, queryParams, fragment, source }` イベントに揃えます。React Native では `Linking.getInitialURL()` を読む前にリンクの受信を監視します。起動時の URL 取得に時間がかかっても、先に届いたフォアグラウンドのリンクを上書きしません。

## Universal Links と Android App Links（`hozo links`）

`@hozo/navigation` はドメインとアプリの関連付けに必要な設定を Web 側とアプリ側の両方で生成し、検証します。

1. **Web の `.well-known` ファイル**には `@hozo/cli` の `hozo links` または `@hozo/navigation/verification/node` を使います。`hozo-links.json` から `/.well-known/apple-app-site-association` と `/.well-known/assetlinks.json` を生成し、アプリ ID を検証して証明書の SHA-256 フィンガープリントの表記を統一します。CI で `pnpm exec hozo links --check` を実行すると設定のずれを検出できます。
2. **Expo 設定プラグイン（`@hozo/navigation/expo-config`）** は `app.json` に `scheme`、iOS の `associatedDomains`、Android の `autoVerify` 付き HTTPS `intentFilters` を追加します。繰り返し実行しても重複しません。

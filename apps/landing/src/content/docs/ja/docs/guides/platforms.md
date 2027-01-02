---
title: "プラットフォームごとの書き分け"
description: "iOS、Android、Web のいずれかでスタイル、値、コンポーネント全体を変更する方法を紹介します。"
sidebar:
  order: 4.6
---

同じコンポーネントが Web、iOS、Android で動作します。環境によって動作を変えたい場合は、違いの範囲に合わせて次の方法を選びます。

| 変えるもの | 使うもの |
| --- | --- |
| スタイル | クラスの `ios:`、`android:`、`native:`、`web:` |
| 値や処理を実行するかどうか | `@hozo/rn-compat` の `Platform` |
| コンポーネント全体や特定の環境でのみ使えるライブラリ | `.native.tsx` ファイル |

## スタイル

```tsx
<View className="p-4 ios:pt-6 android:pt-2 web:max-w-xl" />
```

| バリアント | 適用先 |
| --- | --- |
| `ios:` | iOS |
| `android:` | Android |
| `native:` | すべての OS の React Native |
| `web:` | Web |

- 記述順にかかわらず、同じクラスのバリアントなしの指定より優先されます。
- `web:md:p-8`、`dark:ios:bg-black` のように、ほかのバリアントと任意の順序で組み合わせられます。
- `not-` で条件を反転できます。`not-ios:p-2` は Android と Web で適用されます。
- 別の環境向けのクラスはビルドから除外されます。たとえば `web:cursor-pointer` はネイティブアプリに何も追加せず、警告も出ません。iOS と Android はビルドを共有するため、`ios:` と `android:` の両方が含まれ、端末で選択されます。

この 4 つは Tailwind 独自のバリアントではありません。[NativeWind](https://www.nativewind.dev/) にも同じものがあります。Hozo の対象外の要素を Tailwind の Vite プラグインが処理する場合など、別のツールでクラスをコンパイルするときは次の宣言が必要です。

```css
@custom-variant web (@media all);
@custom-variant native (@media not all);
@custom-variant ios (@media not all);
@custom-variant android (@media not all);
```

## 値

```tsx
import { Platform } from '@hozo/rn-compat'

const hitSlop = Platform.OS === 'web' ? 0 : 8
const font = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'ui-monospace' })
```

iOS と Android では React Native 標準の `Platform` です。Web では `OS` が `'web'` になり、`react-native-web` は不要です。[`@hozo/rn-compat`](../../reference/rn-compat/) をインストールして使います。

クラスの選択にはバリアントを使いましょう。`className={Platform.OS === 'ios' ? 'pt-6' : 'pt-2'}` と書いても動きますが、`pt-2 ios:pt-6` ならインポートなしで同じ指定ができます。

## コンポーネント

通常のファイルと同じ場所に React Native 版を置きます。iOS と Android では Metro が `.native.tsx` を選び、ほかの環境では通常のファイルが使われます。

```
map.tsx          the Web
map.native.tsx   iOS and Android
```

```tsx
import { Map } from './map'
```

Metro は `.native.tsx` より先に `.ios.tsx` と `.android.tsx` を探します。コンポーネントの呼び出し側では TypeScript が通常のファイルだけを参照して型を検査するため、どの版でも同じプロパティを受け取るようにしてください。

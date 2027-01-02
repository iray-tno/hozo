---
title: "Native のフォーカス管理 (@hozo/native)"
description: "Android でダイアログを閉じたときに TalkBack のフォーカスを戻すための任意のネイティブモジュールです。"
sidebar:
  order: 7
---

`@hozo/native` は Hozo で唯一、プラットフォーム固有のネイティブコードを同梱するパッケージです。役割は 1 つで、Android で `Dialog` を閉じたとき、開いたボタンに TalkBack のアクセシビリティフォーカスを確実に戻します。

Hozo 自体は `@hozo/native` をインポートしません。必要なアプリでインストールし、関数を `@hozo/behaviors/native` に渡します。

```sh
pnpm add @hozo/native
# Rebuild the Android app so React Native autolinking includes the module
```

```ts
// index.js or App.tsx (beside root component registration)
import { setAccessibilityFocusMover } from '@hozo/behaviors/native'
import { moveAccessibilityFocus } from '@hozo/native'

setAccessibilityFocusMover(moveAccessibilityFocus)
```

この呼び出しにプラットフォームの判定は不要です。iOS やネイティブモジュールがバイナリにリンクされていない Android では `moveAccessibilityFocus` が `undefined` になり、`setAccessibilityFocusMover` は既定の JavaScript の動作を維持します。

## JavaScript だけでは解決できない理由

`Dialog` は閉じるときに、開いた要素にアクセシビリティフォーカスを戻すよう OS に要求します。

- **iOS** では `AccessibilityInfo.setAccessibilityFocus` が `UIAccessibility` に届き、毎回確実に移動できます。このため `@hozo/native` には `ios/` ディレクトリがありません。
- **Android** では JavaScript の `sendAccessibilityEvent(view, 'focus')` が `TYPE_VIEW_FOCUSED` を送ります。ダイアログが閉じてウィンドウマネージャーの処理が落ち着く前に届くと、TalkBack は要求を破棄し、少し後に自身の履歴からフォーカスを復元します。その結果、別の要素にフォーカスが移ることがあります。

React Native にはアクセシビリティフォーカスの移動先を確認する API がないため、JavaScript からは要求が成功したか判別できません。

`@hozo/native` はネイティブ側でウィンドウのアクセシビリティイベントを監視します。

1. 最初の `TYPE_VIEW_FOCUSED` を送ります。
2. ウィンドウ内で最初にアクセシビリティフォーカスを受け取るビューを確認します。
3. 開いた要素と違う場合、この時点ではウィンドウが安定しているので、**もう一度だけ**要求を送ります。

最初の移動先だけを確認し、再試行は最大 1 回に限ります。利用者自身が移動したフォーカスを引き戻すことはありません。

## 導入に必要なもの

`docs/decisions/006-shipping-native-code.md` には、この機能を `@hozo/core` から分けて任意のパッケージにした理由が記録されています。

- **ネイティブビルド**が必要です。初回の自動リンクには Gradle ビルドが必要で、JavaScript の再読み込みだけでは反映されません。
- **標準の Expo Go** では使えません。開発ビルド（`expo run:android` または prebuild）を使います。
- **React Native の新アーキテクチャの ABI** を使います。React Native 0.87 の新アーキテクチャでビルド、検証しています。

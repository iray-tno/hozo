---
title: "React Native 互換機能 (@hozo/rn-compat)"
description: "既存の React Native アプリを react-native-web から移行するための互換コンポーネントとプラットフォーム API です。"
sidebar:
  order: 8
---

`@hozo/rn-compat` は既存の React Native アプリを Hozo に移行するための互換コンポーネントと JSX 以外の API を提供します。対応範囲では `react-native-web` への依存を外せます。

```tsx
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Dimensions,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useColorScheme,
  useWindowDimensions,
} from '@hozo/rn-compat'
```

## 環境ごとの動作

- **React Native** ではパッケージの `react-native` エクスポート条件により、React Native 自身の実装が直接使われます。iOS や Android で `@hozo/rn-compat` から `Platform` や `StyleSheet` をインポートすると、React Native と同一のオブジェクトが得られます。
- **Web** では `react-native-web` を読み込まず、必要な機能に絞ったアクセシブルな DOM 実装を提供します。

基本の UI プリミティブ（`View`、`Text`、`Pressable`、`Image`、`TextInput`、`ScrollView`、`FlatList`、`RefreshControl`）は `@hozo/primitives` または `@hozo/core` からインポートします。

## 対応範囲

- **コンポーネント**は `Modal`、`ActivityIndicator`、`TouchableOpacity`、`TouchableWithoutFeedback` です。すべて Hozo コンパイラの変換対象です。[プリミティブのリファレンス](../primitives/)も参照してください。
- **アニメーション**はスタイルで制御するラッパー用の `Animated.View` に対応します。`Animated` のグラフ全体、ドライバー、補間は対象外です。
- **プラットフォームとレイアウトの API** は `Platform`、`Dimensions`、`Keyboard`、`AccessibilityInfo`、`StyleSheet`、`PanResponder`、`useColorScheme`、`useWindowDimensions` です。

## インポートの自動書き換え

`@hozo/rn-compat` から直接インポートするか、移行時に既存の `react-native` からのインポートを Hozo で書き換えます。

1. **ビルド時（Web のみ）** に書き換えるには、バンドラーで `unloweredReactNativeJsx` を `'warn'` または `'error'` に設定します。Web コンパイラは対応 API のインポート元を `react-native` から `@hozo/rn-compat` に自動で変更します。パッケージが `package.json` にない場合は `RN_COMPAT_NOT_INSTALLED` を警告します。
2. **ソースコードの書き換え（`hozo dry-fit --fix`）** には `npx @hozo/cli dry-fit . --fix --write` を実行します。共有ソースに同じ変更を書き込み、依存関係の境界を Git で確認できるようにします。[移行監査ガイド](../../migration/migration-audit/)を参照してください。

---
title: "移行事例　Bluesky social-app"
description: "Bluesky の React Native アプリ 1,660 ファイルを監査、コンパイルし、react-native-web への依存が残る箇所を調べました。"
sidebar:
  order: 3
---

本番の React Native コードで Hozo を検証するため、**Bluesky の [`bluesky-social/social-app`](https://github.com/bluesky-social/social-app)** をコミット `007c893de107c2ecbf2188d618196075f19c8f5a` に固定し、再現可能な 2 種類の計測を行います。

1. **`pnpm measure:bluesky`** は作成された JS／TS ファイル全 1,660 件を [`hozo dry-fit`](../migration-audit/) で読み取り専用の静的監査にかけます。
2. **`pnpm measure:bluesky:rnw-free`** は Expo Webpack の本番ビルドでアプリ側の `.ts` と `.tsx` を Hozo でコンパイルし、`react-native` と `react-native-web` のモジュール解決を止めて依存箇所を特定します。

コンパイラの対応範囲や診断の変化が差分に出るよう、両レポート（`bluesky-social-app.md`、`bluesky-rnw-free-build.md`）を [`docs/measurements/`](https://github.com/iray-tno/hozo/tree/main/docs/measurements) に保存しています。

---

## 1. コンパイラの静的監査（`pnpm measure:bluesky`）

### 対象範囲

| 項目 | 値 |
| --- | --- |
| リポジトリとコミット | `bluesky-social/social-app` @ `007c893de107c2ecbf2188d618196075f19c8f5a` |
| 作成されたファイル | **1,660**（`.tsx` が 1,049、`.ts` が 611、計 **7,216,111 バイト**） |
| 環境別内訳 | 共通 1,550、`.web` が 89、`.native`／`.ios`／`.android` が 21 |
| スタイル指定 | `style` が 651 ファイル、`className` が 9 ファイル、Bluesky の `atoms.*` への参照が 695 ファイル |

### 主な結果

1. **全 1,660 ファイルで解析・コンパイルの失敗は 0 件でした。** 拡張子に合わせて `.tsx` を TSX、`.ts` を TypeScript として解析するため、`.ts` の `async <T>(...) =>` のようなジェネリックなアロー関数を TSX と誤認しません。
2. **573 ファイルで Web 向け 1,193 件、Native 向け 1,149 件のコンポーネントを変換しました。** `UNLOWERED_REACT_NATIVE_JSX` は 0 件、DOM 要素に `[styleA, styleB]` をそのまま渡す違反も 0 件でした。
3. **Web 対象の全 1,639 ファイルで `react-native` に直接結び付いた JSX タグは 0 件になりました。** アプリの `<View>`、`<Text>`、`<Pressable>`、`<ScrollView>`、`<FlatList>`、`<Image>`、`<TextInput>`、`<Modal>`、`<ActivityIndicator>`、`<TouchableOpacity>` はすべて意味に合った DOM または Hozo の Web コンポーネントに変換されました。
4. **警告 218 件、エラー 0 件でした。**
   - `RN_COMPAT_NOT_INSTALLED` が 135 件。`Platform`、`StyleSheet`、`Keyboard`、`Dimensions` のインポート元を Web コンパイラが書き換えた先の `@hozo/rn-compat` が、変更前の Bluesky に未導入でした。
   - Bluesky 側のアクセシビリティ指摘は 82 件。`ARIA_NAME_PROHIBITED` が 40 件、`A11Y_INTERACTIVE_WITHOUT_ROLE` が 30 件、`A11Y_INTERACTIVE_NESTING` が 4 件、`A11Y_PRESS_WITHOUT_KEYBOARD` が 3 件、`A11Y_MISSING_ACCESSIBLE_NAME` と `ARIA_INCOMPLETE_PATTERN` が各 2 件、`ROLE_HAS_NO_WEB_EQUIVALENT` が 1 件です。
   - `UNSAFE_PROP_SPREAD_AFTER_STYLE` が 1 件です。

`className` を使う 9 ファイルでクラス関連の警告はありませんでした。件数は保存済みレポートの[診断表](https://github.com/iray-tno/hozo/blob/main/docs/measurements/bluesky-social-app.md#diagnostics)に基づきます。

### Web での `react-native` のインポートと参照

Web 向け 1,639 ファイルの `react-native` の各バインディングが実際にどう変換されたかを記録しました。型参照 720 件は別集計で、移行作業の対象外です。

- **インポート**は Hozo に移ったものが 213 件、型のみが 406 件、`react-native` の宣言が残ったものが 668 件、転送関係の評価対象外が 2 件です。タグの使用箇所をすべて変換し、不要な宣言の削除をバンドラーに任せる場合もあるため、宣言が残っても使われているとは限りません。
- **JSX タグ**は開始・終了合わせて 5,094 箇所です。5,056 箇所は出力に置き換わり、38 箇所はインポート元が Hozo に移ったためタグ名が残りました。
- **その他の実行時参照**は 323 件中 187 件が Hozo に移ったインポート経由、121 件が `react-native` に到達し、生成コード内の 15 件は評価対象外です。残ったのは `Alert.alert`（28）、`LayoutAnimation.configureNext`（23）、`LayoutAnimation.Presets.easeInEaseOut`（22）、`AppState.addEventListener`（7）、`Linking.openURL`（6）などです。Hozo に移った `StyleSheet.create`（47）、`Platform.OS`（32）、`Keyboard.dismiss`（24）も動作の一致は別途検証が必要です。

数値の出典は保存済みの[レポート](https://github.com/iray-tno/hozo/blob/main/docs/measurements/bluesky-social-app.md)です。

---

## 2. 本番 Webpack ビルドから RNW を外す実験（`pnpm measure:bluesky:rnw-free`）

ソース内の JSX を変換しても、本番バンドルから `react-native-web` を取り除けるとは限りません。依存グラフ全体を調べるため、`scripts/measure-rnw-free-build.mjs` で Bluesky の Expo Webpack 本番ビルドを 3 通り実行します。

1. **変更前**は標準の Expo Webpack 本番ビルドです。
2. **Hozo 変換あり**では Babel／Webpack の前にアプリの `src/**/*.{ts,tsx}` を Hozo の Web 変換に通します（`unloweredReactNativeJsx: 'error'`）。
3. **Hozo 変換と RNW 遮断**ではさらに Webpack で `react-native` と `react-native-web` を存在しないモジュールに割り当て、残った要求をすべて失敗させて要求元を追跡します。

### 3 つのビルドの結果

| ビルド | Webpack エラー | 同梱した `react-native-web` モジュール | 分かったこと |
| --- | --- | --- | --- |
| 1. 変更前 | 0 | 74（圧縮前 430,839 バイト） | ビルドは成功し、約 431 KB の `react-native-web` が含まれます。 |
| 2. Hozo 変換（`src/`） | 0 | 71 | Bluesky の本番 Webpack 環境でも Hozo の Web 出力をコンパイルしてバンドルできます。 |
| 3. Hozo 変換と RNW 遮断 | 274 件（177 モジュールから 270 要求） | 0 | 完全な除去を阻むのは **アプリの 35 モジュール**（JSX 以外のプラットフォーム API）と **外部 40 パッケージの 138 モジュール**です。 |

### アプリの 35 モジュールと外部 40 パッケージに依存が残る理由

1. **アプリ内の P0 の未対応箇所は 0 件です。** Hozo の変換と `Pressable`、`TextInput`、`FlatList`、`ScrollView`、`@hozo/rn-compat` の API への移行後、到達可能なアプリモジュールでは P0 の基本要素（`View`、`Pressable`、`FlatList`、`ScrollView`、`TextInput`）と P1 の基盤 API（`Dimensions`、`useWindowDimensions`、`useColorScheme`、`AccessibilityInfo`）の不足はともに 0 件でした。
2. **アプリの 35 モジュール**は `Linking`、`AppState`、`Share`、`InteractionManager`、`LayoutAnimation`、`Alert`、`BackHandler`、`findNodeHandle` などのサービスや命令型 API を使っています。2 モジュールでは `Animated` も一部使用しています。いずれもビューやスタイルのプリミティブではありません。
3. **外部の 138 モジュール**は React Native ライブラリ 40 件に由来します。主なものは `@sentry/react-native`（24）、`@react-navigation/elements`（19）、`react-native-keyboard-controller`（19）、`react-native-reanimated`（9）、`@react-navigation/bottom-tabs`（8）、`expo-image`（5）、`react-native-progress`（5）、`@react-navigation/native`（4）、`react-native-svg`（4）です。`node_modules` 内のこれらのパッケージは `react-native` 向けに配布されるため、残したまま `react-native-web` を除くには Web 専用のエントリか、バンドラーで `@hozo/rn-compat` に割り当てる設定が必要です。

## 両方の計測を手元で再現する

Hozo リポジトリ内で実行してください。

```sh
# 1. Static migration audit (~10s warm; clones pinned social-app into temp/social-app on first run)
pnpm measure:bluesky

# 2. Production Webpack RNW-free boundary experiment (requires Node 24 for Bluesky's lockfile)
mise exec node@24.19.0 -- pnpm measure:bluesky:rnw-free
```

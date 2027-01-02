---
title: "SVG (@hozo/svg)"
description: "共通の SVG 要素で図形、アイコン、リンク、フィルターを Web と React Native に描画します。"
sidebar:
  order: 1
---

`@hozo/svg` は Web と React Native で同じ名前空間の SVG プリミティブを提供します。

```tsx
import { Svg } from '@hozo/svg'

export function Mark() {
  return (
    <Svg viewBox="0 0 24 24" accessibilityLabel="Complete">
      <Svg.Circle cx={12} cy={12} r={10} />
      <Svg.Path d="M8 12l3 3 5-5" />
    </Svg>
  )
}
```

**単独利用に対応:** Hozo コンパイラなしの既存 React / React Native アプリでもランタイムコンポーネント経由で動作します（Native は `react-native-svg`、拡張フィルターは任意の Skia レンダラー）。Hozo のビルドプラグインを追加すると、Web ではラッパーなしの標準 `<svg>` / `<circle>` / `<path>` 要素へ直接展開され、Native では `fill-*` / `stroke-*` クラスがコンパイルされ、Metro で未使用時は Skia フィルターのエントリが除外されます（[パッケージを単独で使う](../../standalone/)）。

React Native で SVG を描画するプロジェクトだけに `react-native-svg`（`15.9.0` 以降）をインストールします。React Native 0.89 の Android ビルドには `15.16.1` 以降が必要です。

```sh
pnpm add @hozo/svg
# On React Native only:
npx expo install react-native-svg
```

`Svg.Link` は Web では SVG 内の `<a href>`、React Native ではルーターと連携する押下可能なグループになります。`Link` や `Button href` と同じ [`@hozo/navigation`](../../reference/navigation/) プロバイダーに接続します。

## アイコン（`Icon`）

`Icon` はデータからアイコンを描きます。Web ではインラインの `<svg>`、React Native では `react-native-svg` を使います。

```tsx
import { Icon } from '@hozo/svg'
import { Search, Wifi } from 'lucide' // or the set's per-icon module on Metro

<Icon icon={Search} size={16} />                     // beside a word: decorative, hidden
<Icon icon={Wifi} accessibilityLabel="Connected" />  // the information itself: an image
```

- **アイコンセットは同梱しません。** `icon` には `lucide` が各アイコン用に公開する `IconNode` のタプル形式（`[['path', { d }], ['circle', { cx, cy, r }], …]`）を渡します。アプリでセットを選び、使うものだけをインポートします。再エクスポートをまとめたモジュールのツリーシェイキングを行わない Metro では特に重要です。
- **名前を付けない場合は装飾です。** `accessibilityLabel` を省くと Web では `aria-hidden="true"` になり、React Native では TalkBack と VoiceOver から隠れます。指定すると Web では `<title>` 付きの `role="img"`、React Native では読み上げ可能な `image` になります。
- **グリッドの変更**には `viewBox` を使います。既定は `0 0 24 24` です。16 単位のアイコンには `viewBox="0 0 16 16"` を渡します。`strokeWidth` も同じ単位です。輪郭線だけを描くため、Octicons のような塗りつぶし型のセットには `Svg` を使います。
- **色**は周囲の文字色に揃います。Web では `currentColor`、React Native では外側の Hozo のボタンや `View` に付けた `text-*` の色を使い、指定がなければ黒です。別の色にするときだけ `color` を渡します。

## 両環境での SVG フィルター

ぼかし、影、色変換、拡張効果には [SVG フィルター](./filters/)を使います。Native で Skia が必要な組み合わせや、効果が切れる場合や環境差の調べ方を説明しています。

### Android のぼかし半径の補正

Android の基本のぼかしの補正と半径の上限は[環境による違いの確認](./filters/#環境による違いの確認)を参照してください。

## 動作例

- **[SVG のデモ](../../../../svg/)** ではフィルターを操作し、結果を並べて比較できます。
- **[適合状況の一覧](../../../../conformance/)** では Web と React Native のフィルター要素の対応範囲を確認できます。

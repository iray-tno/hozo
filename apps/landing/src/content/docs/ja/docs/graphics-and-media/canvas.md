---
title: "2D Canvas (@hozo/canvas)"
description: "保持型の 2D シーンを宣言し、Web では Canvas 2D、iOS と Android では React Native Skia で描画します。"
sidebar:
  order: 2
---

`@hozo/canvas` では保持型の 2D シーンを JSX で宣言できます。同じシーンを Web ではブラウザーの Canvas 2D API、React Native では `@shopify/react-native-skia` で描画します。

**単独利用に対応:** Hozo コンパイラなしの既存 React / React Native アプリでも、`fill` や `stroke` などの props でそのまま描画できます。Hozo のビルドプラグインを追加すると、両環境で図形要素に `<Canvas.Rect className="fill-red-500" />` のような Tailwind の描画クラスを書けます（[パッケージを単独で使う](../../standalone/)）。

```tsx
import { Canvas } from '@hozo/canvas'

export function Sparkline() {
  return (
    <Canvas
      width={320}
      height={120}
      viewBox={[0, 0, 100, 40]}
      accessibilityLabel="Revenue increased over the last six months"
    >
      <Canvas.Path
        path="M 0 36 L 20 30 L 40 32 L 60 18 L 80 20 L 100 4"
        stroke="#2563eb"
        strokeWidth={2}
        fill="none"
      />
    </Canvas>
  )
}
```

Skia は任意のピア依存なので、Web 専用プロジェクトでネイティブバイナリをダウンロードする必要はありません。React Native アプリでは `@hozo/canvas` と一緒にインストールします。

```sh
pnpm add @hozo/canvas
# On React Native only:
npx expo install @shopify/react-native-skia
```

## シーンの基本要素とメッシュ

`<Canvas>` の中で、シーンに保持する描画ノードを組み合わせます。

- **ベクター図形**には `Canvas.Rect`、`Canvas.Circle`、`Canvas.Line`、`Canvas.Path`、`Canvas.Text`、`Canvas.Group` があります。グループでは入れ子の変換やクリッピングが使えます。
- **インデックス付き三角形メッシュ（`Canvas.TriangleMesh`）** は三角形を SVG パス文字列に変換せず、投影した形状を直接描画します。

`Canvas.TriangleMesh` は頂点ごとの sRGB カラーとアフィン変換による UV テクスチャマッピングに対応します。色の補間には Native で Skia の `Vertices`、Web の Canvas 2D で範囲を制限した重心座標ベースのグラデーションを使います。

```tsx
<Canvas.TriangleMesh
  vertices={[
    { x: 10, y: 10 },
    { x: 90, y: 10 },
    { x: 50, y: 70 },
  ]}
  colors={[
    { r: 1, g: 0, b: 0 },
    { r: 0, g: 1, b: 0 },
    { r: 0, g: 0, b: 1 },
  ]}
/>
```

テクスチャには `wrap: 'clamp' | 'repeat' | 'mirror'`（軸別には `wrapX` と `wrapY`）、`filter: 'linear' | 'nearest'`、線形 RGB での `intensity` と `tint` による調整を指定できます。

## 図形の当たり判定と操作

描画スタイルは[描画と className](./paint/)を参照してください。テーマの値には静的なクラス、実行時に変わる値には明示的なプロパティを使います。

Canvas の各末端ノードで、両環境共通の `onPress` と移動先を示す `href` を使えます。

```tsx
<Canvas.Rect
  x={40}
  y={10}
  width={20}
  height={30}
  href="/orders/42"
  accessibilityLabel="Open order 42"
  onPress={(event) => {
    // event.point is in viewBox/scene coordinates;
    // event.surfacePoint is in CSS pixels / RN layout points (for tooltips).
    if (event.ctrlKey || event.metaKey || event.shiftKey) {
      event.preventDefault()
      toggleSelectedOrder(42)
    }
  }}
/>
```

- **当たり判定**では保持したシーンを描画順の逆にたどり、図形の形状を調べます。`viewBox`、`fit`、入れ子のグループの `translate`、`rotate`、`scale`、`origin`、クリップ矩形を考慮します。イベントハンドラーや `disabled` だけの変更なら、再描画せず操作対象の登録情報を更新します。
- **ナビゲーション**は `href` で [`@hozo/navigation`](../../reference/navigation/) に接続します。ブラウザーでは Ctrl／Command キーを押しながらのクリックや中央ボタンのクリックも使えます。
- **キーボードと読み上げ**に対応するため、`onPress` または `href` と `accessibilityLabel` を持つ各図形に、フォーカス可能な要素を自動で用意します。Web では視覚的に隠した兄弟レイヤーに `<button>` や `<a href>` を置き、React Native ではアクセシブルなノードを作ります。
- **フォーカスの表示**には、Web では隠れたボタンに対応する図形の周りにリングを描きます。独自に描く場合は `focusRing={false}` と図形の `onActiveChange` を使います。

## 3 つのアクセシビリティモード

ピクセル自体は意味を伝えられないため、各 `<Canvas>` のルートで次のいずれかを指定します。

1. **`accessibilityLabel`** は名前付きの画像 1 枚（`role="img"`）として公開します。
2. **`accessibleFallback`** は描画面を支援技術から隠し、同じデータから作った `<table>` や `<List>` などを視覚的に隠した兄弟要素として描画します。画像ロールの外に置くので表やリストの意味が保たれます。
   ```tsx
   <Canvas
     width={320}
     height={120}
     accessibilityLabel="Revenue by quarter"
     accessibleFallback={
       <table>
         <caption>Revenue by quarter</caption>
         <tbody>{/* rows built from the same data */}</tbody>
       </table>
     }
   >
     {/* visual marks */}
   </Canvas>
   ```
3. **`decorative`** はキャンバスと描画面全体を支援技術から隠します（`aria-hidden="true"`）。

## 動作例

- **[2D Canvas のデモ](../../../../canvas/)** では `@hozo/canvas` で作った金融チャートを操作できます。

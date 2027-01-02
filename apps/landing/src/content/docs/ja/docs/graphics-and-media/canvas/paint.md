---
title: "Canvas の描画と className"
description: "静的な Tailwind クラスを Canvas の描画プロパティに変換し、実行時に変わる値は直接指定します。"
---

描画した図形は DOM 要素や React Native のビューとは異なります。Hozo は**静的な** `className` をビルド時に描画プロパティに変換できますが、シーン全体に CSS のカスケードは適用しません。外側の Canvas ビューへのスタイル指定は別に行います。

## 静的なクラスの指定

```tsx
import { Canvas } from '@hozo/canvas'

export function PaintSwatch() {
  return (
    <Canvas width={80} height={56} decorative>
      <Canvas.Rect
        x={8}
        y={8}
        width={64}
        height={40}
        className="bg-blue-500/50 border-2 border-blue-700"
      />
    </Canvas>
  )
}
```

この矩形では、コンパイラが背景を `fill` に、枠線を `stroke` と `strokeWidth` に変換します。色はプロジェクトのテーマから取得し、描画環境ごとに出力します。矩形に必須の `width` と `height` は塗りや線とは別に明示します。

両環境で使いやすいのは `fill-*`、`stroke-*`、線幅、`opacity-*` です。図形の種類によって使える指定は異なります。`rounded-*` は `Canvas.RoundedRect` の角の半径に、`text-sm` や `font-semibold` は `Canvas.Text` に使います。`x` や `y` は引き続きシーン内の座標です。

## 変化する値をプロパティで渡す

実行時にクラス文字列を組み立てず、React の状態やデータから描画プロパティを計算します。この方法はモジュールをコンパイルしない場合も使えます。

```tsx
import { Canvas } from '@hozo/canvas'

export function StatusSwatch({ selected }: { selected: boolean }) {
  return (
    <Canvas width={80} height={56} decorative>
      <Canvas.RoundedRect
        x={8}
        y={8}
        width={64}
        height={40}
        radius={6}
        fill={selected ? '#2563eb' : '#cbd5e1'}
        stroke="#334155"
        strokeWidth={2}
      />
    </Canvas>
  )
}
```

## クラスが効かないとき

`CANVAS_CLASS_NOT_LOWERED` は、図形のクラスの一部または全部を変換できなかったことを示します。同じリストに含まれる対応済みのリテラルは変換できます。未変換のクラスに描画を依存させないでください。

- 動的に生成するクラス文字列を `fill`、`stroke`、`opacity` などの明示的な値に置き換えます。
- `hover:` などの CSS セレクターが図形に適用されるとは限りません。[シーンのイベントハンドラー](../#図形の当たり判定と操作)で描画プロパティを更新します。
- 幅のパーセント指定など、レイアウトを確定しないと解決できないクラスには、シーンの単位で値を指定します。親ビューのレイアウトと図形の形状は別に決まります。

形状、操作、アクセシビリティについては [2D Canvas](../) を参照してください。

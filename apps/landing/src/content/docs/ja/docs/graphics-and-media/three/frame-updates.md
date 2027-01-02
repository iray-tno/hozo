---
title: "Three.js のフレーム更新"
description: "必要なときだけ描画する方法と、シーンの構造変更や連続アニメーションの扱いを説明します。"
---

ここでは Three.js の `scene` と `camera` を受け取る `ThreeCanvas` のうち、共通の投影処理と Web の GPU 描画を扱います。レンダラーの選択と React Three Fiber は [Three.js と 3D](../) を参照してください。

## 変更があったときだけ描画する

図やモデルがほとんどの時間静止しているなら、既定の `frameloop="demand"` を使います。描画面のプロパティやサイズを変えると再描画を予約できますが、既存の Three.js オブジェクトを直接変更しても `scene` の参照は変わりません。

操作によって部品を回転、移動するだけなら、変更後に描画面の ref から `invalidate()` を呼びます。

```tsx
import { Button } from '@hozo/core'
import { ThreeCanvas, type ThreeCanvasHandle } from '@hozo/three'
import { useRef } from 'react'
import type { Object3D, PerspectiveCamera, Scene } from 'three'

export function AdjustableModel({
  scene,
  camera,
  part,
}: {
  scene: Scene
  camera: PerspectiveCamera
  part: Object3D
}) {
  const surface = useRef<ThreeCanvasHandle>(null)
  return (
    <>
      <ThreeCanvas
        ref={surface}
        scene={scene}
        camera={camera}
        width={320}
        height={180}
        accessibilityLabel="Adjustable product model"
      />
      <Button
        onPress={() => {
          part.rotation.y += Math.PI / 12
          surface.current?.invalidate()
        }}
      >
        Turn model
      </Button>
    </>
  )
}
```

## 構造の変更には revision を使う

支援技術で操作できる対象が変わる可能性がある場合は、一連の変更後に `revision` の値を増やします。例えば部品の表示・非表示、読み上げ名、カメラのレイヤーに含めるオブジェクトを変更した場合です。React の更新時に描画と操作要素の両方が更新されます。アニメーションのフレームごとに増やす必要はありません。

## フレームループで動かす

連続して動かすには `frameloop="always"` を使います。`onFrame` はフレームオブジェクトを受け取るので、`onFrame={({ delta }) => …}` のように分割代入します。`delta` は前のフレームからの経過秒数です。毎秒 1 ラジアンの回転なら角度に `delta` を加えます。フレームの時間を React の状態で管理せず、Three.js オブジェクトを直接変更します。

WebGL と WebGPU は連続フレームをレンダラーに直接渡します。共通の投影処理では CPU でシーンを投影するため、大規模なシーンでは必要時のみの描画から始め、実際の負荷を計測してから連続描画を選んでください。

### 動きを減らす設定への対応

`motion-safe:` などの CSS クラスでは `onFrame` を止められません。`@hozo/core` または `@hozo/behaviors` の `useReducedMotion()` で OS 設定を取得し、動きを減らす場合は必要時だけの描画に切り替えます。

```tsx
import { useReducedMotion } from '@hozo/core'
import { ThreeCanvas } from '@hozo/three'

export function RotatingModel({ scene, camera, onFrame }) {
  const reduced = useReducedMotion()
  return (
    <ThreeCanvas
      scene={scene}
      camera={camera}
      frameloop={reduced ? 'demand' : 'always'}
      onFrame={onFrame}
      accessibilityLabel="Rotating product model"
    />
  )
}
```

`useReducedMotion()` は SSR 中と React Native の `AccessibilityInfo.isReduceMotionEnabled()` の結果が返るまで `true` を返し、ループが始まってすぐに止まるのを防ぎます。

### 画面外での一時停止（Web）

Web の `frameloop="always"` はキャンバスがスクロールで表示範囲外に出たり、タブが非表示になったりすると自動で停止し、再表示時に再開します。再開直後のフレームの `delta` は `0` で、停止時間は `elapsed` に加算されないためシミュレーションが飛びません。`frameloop="demand"` と明示的な `invalidate()` の動作は変わりません。

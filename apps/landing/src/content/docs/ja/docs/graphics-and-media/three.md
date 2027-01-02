---
title: "Three.js と 3D (@hozo/three)"
description: "共通の投影処理、WebGL、WebGPU、React Three Fiber を選び、3D オブジェクトをキーボードや読み上げで操作できるようにします。"
sidebar:
  order: 3
---

`@hozo/three` は 5 つのエントリを通して Three.js のシーンと React Three Fiber を Hozo のレイアウト、操作、アクセシビリティの仕組みに接続します。

**単独利用に対応:** すべてのエントリが Hozo コンパイラなしの既存 React / React Native アプリで標準の `three` シーンと props のまま動作します。Hozo のビルドプラグインを追加すると外枠の `className` や Canvas 側の最適化と統合されます（[パッケージを単独で使う](../../standalone/)）。

| エントリ | レンダラー | 対応環境 | 用途 |
| --- | --- | --- | --- |
| `@hozo/three` | [`@hozo/canvas`](../canvas/) への共通の投影処理 | Web と React Native | GPU コンテキストを使わない 3D 図、グラフ、ワイヤーフレーム、法線・基本色・テクスチャ付きのメッシュ |
| `@hozo/three/webgl` | Three.js の `WebGLRenderer` | Web | WebGL による照明、PBR シェーダー、影、後処理 |
| `@hozo/three/webgpu` | Three.js の `WebGPURenderer`（必要に応じて WebGL 2 に切り替え） | Web | 必要時に非同期で初期化する WebGPU パイプライン |
| `@hozo/three/r3f` | React Three Fiber（`@react-three/fiber`） | Web | JSX でシーンを宣言（WebGL または非同期の WebGPU ファクトリー） |
| `@hozo/three/r3f-native` | React Three Fiber と `expo-gl` | React Native（Expo prebuild） | iOS と Android での実験的な GPU による 3D 描画 |

## 共通の投影処理（`@hozo/three`）

ルートのエントリでは Three.js の `Scene` と `Camera` から保持型の `@hozo/canvas` シーンに投影し、Web では Canvas 2D、React Native では Skia で描画します。

```tsx
import { ThreeCanvas } from '@hozo/three'
import { BoxGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene } from 'three'

const scene = new Scene()
scene.add(new Mesh(new BoxGeometry(), new MeshBasicMaterial({ color: '#2563eb' })))

const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 100)
camera.position.z = 4

export function Diagram() {
  return (
    <ThreeCanvas
      accessibilityLabel="Product enclosure diagram"
      scene={scene}
      camera={camera}
      width={320}
      height={180}
    />
  )
}
```

### 共通の投影処理が対応する機能

- **カメラと表示領域**は `PerspectiveCamera`（`cameraResize="manual"` 以外はアスペクト比を自動更新）、`OrthographicCamera`、`ArrayCamera` の副表示領域に対応します。
- **形状とメッシュ**にはインデックスの有無を問わず `BufferGeometry`、`InstancedMesh`、`BatchedMesh`、`SkinnedMesh`（CPU による頂点スキニングとモーフターゲットの合成）、`LOD`、`Line`、`LineSegments`、`LineLoop`、`Points`、`Sprite` が使えます。
- **マテリアル**は `MeshBasicMaterial`（単色、頂点ごとの RGB／RGBA、ワイヤーフレーム、アフィン変換を使った `SRGBColorSpace` の UV カラーテクスチャ）、`MeshNormalMaterial`（ビュー空間での滑らかな法線と面ごとの法線）、`LineBasicMaterial`、`LineDashedMaterial`、`PointsMaterial`、`SpriteMaterial` に対応します。
- **シーンの効果**には `Scene.background`（単色または 2D カラーテクスチャ）、`Scene.overrideMaterial`、`Fog`、`FogExp2`、マテリアルのクリッピング平面（`clipIntersection`）、一律の `alphaTest` が使えます。
- **診断**では、PBR の `MeshStandardMaterial`、独自シェーダー、ライト、環境マップなど未対応の GPU 専用機能を描画から除き、`UNSUPPORTED_MATERIAL` などの構造化された情報を返します。

## WebGL と WebGPU（`@hozo/three/webgl`、`@hozo/three/webgpu`）

Web アプリで GPU による照明、PBR マテリアル、シェーダーが必要ならインポート先のサブパスを変更します。

```tsx
import { ThreeCanvas } from '@hozo/three/webgl'
// or: import { ThreeCanvas } from '@hozo/three/webgpu'

<ThreeCanvas
  accessibilityLabel="Interactive product model"
  scene={scene}
  camera={camera}
  frameloop="always"
  onFrame={({ delta }) => {
    mesh.rotation.y += delta
  }}
  onObjectPress={({ object }) => selectPart(object.name)}
/>
```

- **既定では必要時だけ描画します。** `ThreeCanvas` はプロパティ、サイズ、`revision` が変化したとき、または `ref.current.invalidate()` を呼んだときに描画します。`frameloop="always"` なら React の再描画を予約せず `onFrame` で動かし続けられます。
- **React Native で `/webgl` や `/webgpu` をインポートするとエラーになります。** 自動で 2D 投影に切り替わることはありません。

シーン変更後の再描画要求、`revision`、連続描画の使い分けは[フレーム更新](./frame-updates/)を参照してください。

## React Three Fiber（`@hozo/three/r3f` と `@hozo/three/r3f-native`）

R3F でシーンを宣言する場合、`@hozo/three/r3f` は R3F のリコンサイラーに、Hozo のサイズ追従とキーボード・スクリーンリーダー用の操作部を組み合わせます。

```tsx
import { ThreeCanvas } from '@hozo/three/r3f'
import { useRef } from 'react'
import type * as THREE from 'three'

export function ProductPreview({ openInspector }: { openInspector: () => void }) {
  const product = useRef<THREE.Mesh>(null)

  return (
    <ThreeCanvas
      accessibilityLabel="Product preview"
      style={{ width: '100%', height: 360 }}
      camera={{ position: [0, 2, 5] }}
      accessibleObjects={[
        {
          id: 'product',
          label: 'Inspect product',
          object: product,
          onPress: () => openInspector(),
        },
      ]}
    >
      <ambientLight intensity={0.5} />
      <mesh ref={product} onClick={() => openInspector()}>
        <boxGeometry />
        <meshStandardMaterial color="orange" />
      </mesh>
    </ThreeCanvas>
  )
}
```

### フォーカス時に現れる 3D オブジェクトの操作部

名前付きで操作可能な 3D オブジェクトに対して、画面外に実際のボタンやリンク（`href`）を用意します。描画面を直接使う場合は `object.name` や `getAccessibilityLabel`、R3F では `accessibleObjects` を使います。操作部内にフォーカスがない間は画面外に置き、Tab で入るとコントラストの高いシステムカラー `Canvas` と `CanvasText`、または指定した `controlClassName` で表示します。これにより WCAG 2.4.7「フォーカスの可視化」に対応します。

Expo prebuild アプリ（`@hozo/three/r3f-native` と `expo-gl`、`expo-asset`、`expo-file-system`）では、タッチのレイキャストに加えて、同じ `accessibleObjects` 一覧から TalkBack と VoiceOver にネイティブの操作要素を提供します。

## 動作例

- **[Three.js のデモ](../../../../three/)** では組子、金輪継ぎ、大手門継ぎ、河合継手、組紐、千鳥格子の連続アニメーションと、操作できる 3D の組物、機能別の対応状況を確認できます。

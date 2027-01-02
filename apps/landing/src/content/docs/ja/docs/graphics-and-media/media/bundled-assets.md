---
title: "同梱したメディアファイル"
description: "Web の URL と Metro のアセット ID を、共通のプレーヤーに渡せる URI に変換します。"
---

`Audio` と `Video` は URI 文字列を受け取ります。Web バンドラーは URL を直接渡せますが、Metro の `require('./chime.wav')` は数値のアセット ID を返します。数値をそのまま渡したり文字列に変換したりしても、再生に必要な URI にはなりません。

## プレーヤーを共有する

読み込み、エラー、再試行の UI は共通にします。環境ごとに変えるのはソースの値と、それを URI に変換する関数だけです。

```tsx
// BundledTrack.tsx
import { Button, Text } from '@hozo/core'
import { Audio } from '@hozo/media/audio'
import { type MediaSourceResolver, useMediaSource } from '@hozo/media/source'

export function BundledTrack<T>({
  source,
  resolveSource,
}: {
  source: T
  resolveSource: MediaSourceResolver<T>
}) {
  const asset = useMediaSource({ source, resolveSource })
  if (asset.error) {
    return (
      <>
        <Text>{asset.error.message}</Text>
        <Button onPress={asset.reload}>Retry loading audio</Button>
      </>
    )
  }
  if (!asset.uri) return <Text>Loading audio…</Text>
  return <Audio src={asset.uri} accessibilityLabel="Notification chime" controls />
}
```

## Web ではバンドラーの URL を渡す

例えば Vite ではファイルを URL としてインポートします。`resolveMediaURI` は文字列を検証して返します。ファイルの取得やデコードできるかの確認は行いません。

```tsx
import { resolveMediaURI } from '@hozo/media/source'
import { BundledTrack } from './BundledTrack'
import chimeUrl from './chime.wav?url'

export function Chime() {
  return <BundledTrack source={chimeUrl} resolveSource={resolveMediaURI} />
}
```

## Native では Metro のアセット ID を解決する

Expo ではアプリに音声エンジンとアセット用のピア依存をインストールします。

```sh
npx expo install expo-audio expo-asset
```

このインポートは Native 用のエントリ（例として `Chime.native.tsx`）に置きます。Expo Asset を使うのは明示的に選んだ `/source/expo` だけです。

```tsx
import { resolveExpoMediaAsset } from '@hozo/media/source/expo'
import { BundledTrack } from './BundledTrack'

const chimeAsset: number = require('./chime.wav')

export function Chime() {
  return <BundledTrack source={chimeAsset} resolveSource={resolveExpoMediaAsset} />
}
```

## URI の取得と再生準備の違い

- `useMediaSource` は URI の解決に失敗したときに報告します。`reload()` が再試行するのはこの処理だけです。音声の再生エラーは `Audio.onError` で扱います。
- ソースが変わると次の URI が確定する前に古い URI を消します。無関係な再描画で処理がやり直しにならないよう、同じ関数参照を渡してください。
- キャッシュやオフライン利用の可否はバンドラー、Expo のアセット管理、アプリの方針によります。URI を取得できてもオフライン再生やコーデックへの対応は保証されません。

再生操作、状態、字幕については[動画と音声](../)を参照してください。

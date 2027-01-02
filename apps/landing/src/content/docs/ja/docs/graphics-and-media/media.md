---
title: "動画と音声 (@hozo/media)"
description: "Web と React Native で動画や音声を再生し、共通の操作部で再生位置と字幕を管理します。"
sidebar:
  order: 4
---

`@hozo/media` は `@hozo/core` から独立した動画・音声再生パッケージです。Web では HTML の `<video>` と `<audio>`、React Native では `expo-video` と `expo-audio` を使います。

```sh
pnpm add @hozo/media
# On React Native, install only the engine(s) you use:
npx expo install expo-video expo-audio expo-asset
```

各サブパスは分離されています。Web バンドルには Expo や React Native が入らず、`@hozo/media` は `expo-audio` を、`@hozo/media/audio` は `expo-video` をインポートしません。

[再生例](./playback/)では動画の再生位置や字幕言語を変更し、動画要素を使わずに同梱の音声を再生できます。

## `Video` と `Audio`

```tsx
import { Video, type VideoHandle } from '@hozo/media'
import { Audio, type AudioHandle } from '@hozo/media/audio'
import { useRef } from 'react'

export function Walkthrough({ videoUrl, audioUrl }: { videoUrl: string; audioUrl: string }) {
  const videoRef = useRef<VideoHandle>(null)
  const audioRef = useRef<AudioHandle>(null)

  return (
    <>
      <Video
        ref={videoRef}
        src={videoUrl}
        poster="/poster.png"
        accessibilityLabel="Product walkthrough"
        controls
        muted
        playbackRate={1}
        preservesPitch
        onError={(err) => console.warn(err.operation, err.message)}
      />
      <Audio
        ref={audioRef}
        src={audioUrl}
        accessibilityLabel="Three rising tones"
      />
    </>
  )
}
```

### 共通の再生仕様

- **ソースと名前**には空でない文字列の `src` と `accessibilityLabel` が必要です。
- **`ref` からの操作**には `play(): Promise<void>`、`pause()`、`seekTo(seconds)`、`getStatus()` が使えます。
- **状態の通知（`onStatusChange`）** は `{ src, status: 'loading' | 'ready' | 'ended' | 'error', playing, buffering, currentTime, duration, seekability, error }` を返します。ライブ配信では `duration: null` です。
- **速度と音程**には `playbackRate`（`0.25`～`2`、既定は `1`）と `preservesPitch`（既定は `true`）を使います。範囲外の値は OS ごとに丸めず、ホストを確保する前に例外を投げます。
- **動画のポスター**は `poster` を指定すると、再生または明示的な `seekTo` で実際のフレームが描画されるまで表示されます。Web は `requestVideoFrameCallback`、Native は `onFirstFrameRender` で判定します。両方で Hozo 共通の操作部を映像の下に置き、ポスターがボタンを隠したり、表示の切り替えでフォーカスが外れたりするのを防ぎます。

## 同梱ファイルの準備（`@hozo/media/source`）

Vite と Next は URL 文字列を返し、Metro の `require('./clip.wav')` は数値のアセット ID を返します。`useMediaSource` で読み込み、エラー、再試行の状態を統一できます。

```tsx
import { Audio } from '@hozo/media/audio'
import { resolveMediaURI, useMediaSource } from '@hozo/media/source'
// On Native with Metro numeric assets:
// import { resolveExpoMediaAsset } from '@hozo/media/source/expo'
import { Button, Text } from '@hozo/core'

export function BundledSound({ clip }: { clip: string }) {
  const asset = useMediaSource({ source: clip, resolveSource: resolveMediaURI })

  if (asset.error) {
    return (
      <>
        <Text>Audio asset error: {asset.error.message}</Text>
        <Button onPress={asset.reload}>Retry</Button>
      </>
    )
  }
  if (!asset.uri) return <Text>Loading audio…</Text>
  return <Audio src={asset.uri} accessibilityLabel="Notification chime" />
}
```

共通プレーヤーに Web の URL と Native の Metro アセット ID を渡す一連の例は[同梱したメディアファイル](./bundled-assets/)を参照してください。

## 共通の操作部と読み上げ対応のシーク（`@hozo/media/seek`）

`controls={false}` で標準の操作部を隠し、`VideoControls`、`AudioControls`、または `useMediaSeek` と `@hozo/patterns` の `Slider` を組み合わせます。

```tsx
import { type MediaSeekProps, useMediaSeek } from '@hozo/media/seek'
import { Slider, Text } from '@hozo/core'

export function MediaSeekBar(props: MediaSeekProps) {
  const seek = useMediaSeek(props)
  return (
    <>
      {seek.slider ? (
        <Slider key={seek.key} {...seek.slider} />
      ) : (
        <Text>{seek.position}</Text>
      )}
      {seek.error && <Text>{seek.error}</Text>}
    </>
  )
}
```

ドラッグ中は `useMediaSeek` が手元のプレビュー（「Seek to …」）だけを更新します。離したときにエンジンが報告した移動可能範囲（`status.seekability`）に収めて 1 回だけシークします。

## 時刻に合わせた字幕と WebVTT

`@hozo/media/captions` はエンジンに依存しないインライン字幕（`MediaCaptions`）、選択を外部で制御する言語切り替え用ラジオグループ（`MediaCaptionSelector`）、フック（`useWebVTTCaptions`）を提供します。フックは `@hozo/media/webvtt` の純粋なパーサー `parsePlainTextWebVTT` を使います。

```tsx
import {
  MediaCaptions,
  MediaCaptionSelector,
  useWebVTTCaptions,
  type VideoStatus,
} from '@hozo/media/captions'
import { useState } from 'react'

const languages = [
  { id: 'en', label: 'English', url: '/captions/en.vtt' },
  { id: 'ja', label: '日本語', url: '/captions/ja.vtt' },
]

export function CaptionedOutput({ src, status }: { src: string; status: VideoStatus | null }) {
  const [language, setLanguage] = useState<string | null>('en')
  const track = useWebVTTCaptions({
    mediaSrc: src,
    trackSrc: languages.find((option) => option.id === language)?.url ?? null,
  })

  return (
    <>
      <MediaCaptionSelector
        options={languages}
        value={language}
        onValueChange={setLanguage}
        accessibilityLabel="Caption language"
        offLabel="Captions off"
      />
      <MediaCaptions
        src={track.mediaSrc}
        status={status}
        cues={track.cues}
        enabled={language !== null}
        accessibilityLabel="Captions"
      />
    </>
  )
}
```

音声に重ねて各字幕を読み上げないよう、Web と Native のどちらでも `MediaCaptions` をライブリージョンにしません。プレーヤーが報告する時刻に同期した、名前付きの読み上げ可能なグループとして表示します。

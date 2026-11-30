import { Video, VideoControls, type VideoHandle, type VideoStatus } from '@hozo/media'
import { MediaCaptionSelector, MediaCaptions } from '@hozo/media/captions'
import { useMediaSeek } from '@hozo/media/seek'
import { parsePlainTextWebVTT } from '@hozo/media/webvtt'
import { Slider } from '@hozo/patterns'
import { useRef, useState } from 'react'

const tracks = {
  en: parsePlainTextWebVTT(`WEBVTT

00:00.000 --> 00:02.000
The purple square moves toward the center.

00:02.000 --> 00:04.000
The purple square continues toward the right.
`),
  ja: parsePlainTextWebVTT(`WEBVTT

00:00.000 --> 00:02.000
紫の四角が中央に向かって動きます。

00:02.000 --> 00:04.000
紫の四角が右に向かって動き続けます。
`),
}

const captions = [
  { id: 'en', label: 'English' },
  { id: 'ja', label: '日本語' },
]

export function CaptionedVideo({ src }: { src: string }) {
  const player = useRef<VideoHandle>(null)
  const [status, setStatus] = useState<VideoStatus | null>(null)
  const [language, setLanguage] = useState<string | null>('en')
  const seek = useMediaSeek({ player, status, accessibilityLabel: 'Video position' })
  const cues = language === 'ja' ? tracks.ja : tracks.en

  return (
    <>
      <Video
        ref={player}
        src={src}
        accessibilityLabel="Moving square, silent video"
        controls={false}
        muted
        onStatusChange={setStatus}
        style={{ width: '100%', height: 168, backgroundColor: '#0f172a' }}
      />
      <MediaCaptions
        src={src}
        status={status}
        cues={cues}
        enabled={language !== null}
        accessibilityLabel="Animation captions"
      />
      <VideoControls player={player} status={status} seekStep={1} />
      {seek.slider && (
        <Slider
          key={seek.key}
          {...seek.slider}
          style={{ position: 'relative', height: 44, width: '100%', backgroundColor: '#e2e8f0' }}
          thumbStyle={{
            position: 'absolute',
            top: 0,
            width: 24,
            height: 44,
            backgroundColor: '#4338ca',
          }}
        />
      )}
      <MediaCaptionSelector
        options={captions}
        value={language}
        onValueChange={setLanguage}
        accessibilityLabel="Caption language"
        offLabel="Captions off"
      />
    </>
  )
}

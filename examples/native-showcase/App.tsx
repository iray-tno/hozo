// DIAGNOSTIC for #3184, not for main: how often seeking to the start of a
// paused video with a poster leaves a black view, with and without the fix.
import { Video, type VideoHandle } from '@hozo/media'
import { useMediaSource } from '@hozo/media/source'
import { resolveExpoMediaAsset } from '@hozo/media/source/expo'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'

export default function App() {
  const src = useMediaSource({ source: require('../showcase/assets/hozo-video.mp4'), resolveSource: resolveExpoMediaAsset }).uri
  const poster = useMediaSource({ source: require('../showcase/assets/hozo-video-poster.png'), resolveSource: resolveExpoMediaAsset }).uri
  const [index, setIndex] = useState(0)
  if (!src || !poster) return null
  return <Round key={index} index={index} src={src} poster={poster} next={() => setIndex(index + 1)} />
}

function Round({ index, src, poster, next }: { index: number; src: string; poster: string; next: () => void }) {
  const player = useRef<VideoHandle>(null)
  const started = useRef(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const fixed = index % 2 === 1
  ;(globalThis as any).__hozoRedraw = fixed
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (ms: number, run: () => void) => timers.current.push(setTimeout(run, ms))
  return (
    <View style={{ flex: 1, paddingTop: 200, backgroundColor: '#ffffff' }}>
      <Video
        ref={player}
        src={src}
        poster={poster}
        accessibilityLabel="Moving square, silent video"
        controls={false}
        muted
        onStatusChange={(s) => {
          if (s.status !== 'ready' || started.current) return
          started.current = true
          later(700, () => player.current?.seekTo(0))
          later(1700, () => console.log(`HOZO_FRAME ${index} ${fixed ? 'fixed' : 'before'}`))
          later(3400, next)
        }}
        style={{ width: 320, height: 180, backgroundColor: '#0f172b' }}
      />
    </View>
  )
}

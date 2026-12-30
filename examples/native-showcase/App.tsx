// DIAGNOSTIC for #3184, not for main: how often seeking to the start of a
// paused video with a poster leaves a black view, with and without the fix.
import { Video, type VideoHandle } from '@hozo/media'
import { useMediaSource } from '@hozo/media/source'
import { resolveExpoMediaAsset } from '@hozo/media/source/expo'
import { useEffect, useRef, useState } from 'react'
import { Text, View } from 'react-native'

export default function App() {
  const src = useMediaSource({ source: require('../showcase/assets/hozo-video.mp4'), resolveSource: resolveExpoMediaAsset }).uri
  const poster = useMediaSource({ source: require('../showcase/assets/hozo-video-poster.png'), resolveSource: resolveExpoMediaAsset }).uri
  const [index, setIndex] = useState(0)
  if (!src || !poster) return null
  return <Round key={index} index={index} src={src} poster={poster} next={() => setIndex(index + 1)} />
}


const MODES = ['late-poster', 'heavy', 'hidden']
// Each condition runs twice in a row, without and then with the fix.
function Round({ index, src, poster, next }: { index: number; src: string; poster: string; next: () => void }) {
  const player = useRef<VideoHandle>(null)
  const fixed = index % 2 === 1
  const pair = Math.floor(index / 2)
  const mode = MODES[pair % 3]
  const delay = 40 + (Math.floor(pair / 3) % 25) * 30
  ;(globalThis as any).__hozoRedraw = fixed
  const [cover, setCover] = useState(mode !== 'late-poster')
  const [hidden, setHidden] = useState(false)
  const status = useRef('')
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = []
    const later = (ms: number, run: () => void) => timers.push(setTimeout(run, ms))
    if (mode === 'late-poster') later(delay, () => setCover(true))
    if (mode === 'hidden') {
      later(delay, () => setHidden(true))
      later(delay + 50, () => setHidden(false))
    }
    later(1700, () => {
      try { player.current?.seekTo(0) } catch (e) { console.log('HOZO_SEEK ' + e) }
    })
    later(2400, () => console.log(`HOZO_FRAME ${index} ${mode} ${delay} ${status.current} ${fixed ? 'fixed' : 'before'}`))
    later(3500, next)
    return () => timers.forEach(clearTimeout)
  }, [])
  return (
    <View style={{ flex: 1, paddingTop: 200, backgroundColor: '#ffffff' }}>
      <View style={{ height: 180, display: hidden ? 'none' : 'flex' }}>
        <Video
          ref={player}
          src={src}
          poster={cover ? poster : undefined}
          accessibilityLabel="Moving square, silent video"
          controls={false}
          muted
          onStatusChange={(s) => { status.current = s.status }}
          style={{ width: 320, height: 180, backgroundColor: '#0f172b' }}
        />
      </View>
      {mode === 'heavy' && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 20 }}>
          {Array.from({ length: 1500 }, (_, n) => (
            <View key={n} style={{ width: 8, height: 8, borderWidth: 1 }}><Text style={{ fontSize: 5 }}>{n % 10}</Text></View>
          ))}
        </View>
      )}
    </View>
  )
}

import { View } from '@hozo/core'
import { AudioWaveform, type WaveformMarker } from '@hozo/ui'

const peaks: number[] = [
  0.14, 0.22, 0.35, 0.62, 0.84, 0.71, 0.45, 0.31, 0.24, 0.52, 0.79, 0.94, 0.88, 0.64, 0.42, 0.28,
  0.19, 0.33, 0.58, 0.76, 0.91, 0.82, 0.67, 0.49, 0.36, 0.21, 0.16, 0.44, 0.73, 0.96, 0.85, 0.61,
  0.48, 0.32, 0.25, 0.39, 0.54, 0.41, 0.27, 0.18,
]

const initialMarkers: WaveformMarker[] = [
  {
    id: 'intro',
    timeMs: 4_500,
    label: 'Intro cue',
    note: 'Speaker begins walkthrough.',
    tone: 'accent',
  },
  {
    id: 'clip',
    timeMs: 14_000,
    label: 'Mic pop',
    note: 'Trim or apply high-pass filter.',
    tone: 'danger',
  },
  {
    id: 'pause',
    timeMs: 28_500,
    label: 'Chapter break',
    note: '2-second silence before Q&A.',
    tone: 'warn',
  },
]

export function AudioWaveformDemo() {
  return (
    <View className="w-full max-w-2xl">
      <AudioWaveform
        title="Field interview · take 2"
        peaks={peaks}
        durationMs={40_000}
        defaultCurrentTimeMs={14_000}
        defaultRange={{ startMs: 10_000, endMs: 22_000 }}
        defaultMarkers={initialMarkers}
        defaultSelectedMarkerId="clip"
      />
    </View>
  )
}

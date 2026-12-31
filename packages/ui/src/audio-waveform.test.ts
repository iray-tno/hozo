import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  bucketWaveformPeaks,
  clampTimeMs,
  formatWaveformRange,
  formatWaveformTime,
  layoutAudioWaveform,
  nextMarkerNumber,
  normalizeTimeRange,
  sortWaveformMarkers,
  timeToPercent,
  type WaveformMarker,
} from './audio-waveform-model.ts'

describe('audio-waveform-model', () => {
  it('formats timestamps with carry-safe tenths rounding', () => {
    assert.equal(formatWaveformTime(0), '0:00.0')
    assert.equal(formatWaveformTime(12_340), '0:12.3')
    assert.equal(formatWaveformTime(59_960), '1:00.0')
    assert.equal(formatWaveformTime(119_960), '2:00.0')
    assert.equal(formatWaveformTime(-500), '0:00.0')
    assert.equal(formatWaveformRange({ startMs: 8_000, endMs: 22_500 }), '0:08.0–0:22.5')
  })

  it('clamps time values and normalizes inverted or zero-width ranges', () => {
    assert.equal(clampTimeMs(-100, 30_000), 0)
    assert.equal(clampTimeMs(45_000, 30_000), 30_000)
    assert.equal(timeToPercent(15_000, 30_000), 50)
    assert.deepEqual(normalizeTimeRange({ startMs: 20_000, endMs: 5_000 }, 30_000), {
      startMs: 5_000,
      endMs: 20_000,
    })
    assert.equal(normalizeTimeRange({ startMs: 10_000, endMs: 10_000 }, 30_000), null)
  })

  it('downsamples large peak arrays iteratively without losing envelope maxima', () => {
    const huge = Array.from({ length: 20_000 }, (_, i) => (i === 5_000 ? 0.95 : 0.2))
    const bucketed = bucketWaveformPeaks(huge, 40)
    assert.equal(bucketed.length, 40)
    assert.equal(bucketed[10], 0.95)
    assert.equal(bucketed[0], 0.2)

    const messy = bucketWaveformPeaks([Number.NaN, -0.6, 1.8, 0], 10)
    assert.deepEqual(messy, [0, 0.6, 1, 0])
  })

  it('computes playhead, range flags, bar heights, and scale ticks', () => {
    const layout = layoutAudioWaveform([0, 0.5, 1, 0.25], 40_000, {
      maxBars: 4,
      currentTimeMs: 16_000,
      range: { startMs: 10_000, endMs: 30_000 },
    })

    assert.equal(layout.playheadPct, 40)
    assert.equal(layout.rangeStartPct, 25)
    assert.equal(layout.rangeWidthPct, 50)
    assert.equal(layout.bars.length, 4)
    assert.equal(layout.bars[0]?.heightPct, 12)
    assert.equal(layout.bars[2]?.heightPct, 100)
    assert.equal(layout.bars[0]?.played, true)
    assert.equal(layout.bars[1]?.played, true)
    assert.equal(layout.bars[2]?.played, false)
    assert.equal(layout.bars[0]?.inRange, false)
    assert.equal(layout.bars[1]?.inRange, true)
    assert.equal(layout.bars[2]?.inRange, true)
    assert.equal(layout.bars[3]?.inRange, false)
    assert.deepEqual(
      layout.ticks.map((t) => t.timeMs),
      [0, 10_000, 20_000, 30_000, 40_000],
    )
  })

  it('sorts markers chronologically and generates monotonic marker numbers', () => {
    const markers: WaveformMarker[] = [
      { id: 'm2', timeMs: 25_000, label: 'Marker 2' },
      { id: 'm1', timeMs: 5_000, label: 'Intro' },
      { id: 'm3', timeMs: 99_000, label: 'Marker 4' },
    ]
    const sorted = sortWaveformMarkers(markers, 30_000)
    assert.deepEqual(
      sorted.map((m) => [m.id, m.timeMs]),
      [
        ['m1', 5_000],
        ['m2', 25_000],
        ['m3', 30_000],
      ],
    )
    assert.equal(nextMarkerNumber(sorted, 1), 5)
    assert.equal(nextMarkerNumber(sorted, 7), 7)
    // A translated or a changed label does not free the number in the id.
    assert.equal(nextMarkerNumber([{ id: 'marker-3', timeMs: 0, label: 'マーカー 3' }]), 4)
  })
})

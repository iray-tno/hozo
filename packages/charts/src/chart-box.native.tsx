// The Native half of the chart's box: `onLayout` reports the width the
// parent gives, as ResizeObserver does on Web.
//
// The drawing is one `adjustable` element named with the chart's label: a
// screen reader's swipe up and down move the active datum, and its value
// is the active datum's sentence, which the reader speaks as it changes.
// Being one element hides its children, the drawing's text included. A
// finger on the chart moves the same datum and shows its tooltip. The
// table of the data stays readable beside it, out of sight unless
// `showTable` asks for it; out of sight is a 1-point clipped box rather
// than zero opacity, which iOS treats as gone.
//
// Out of sight, the table is mounted only while a screen reader is running,
// the one thing that reads it. Each cell is a native view here, not a DOM
// node: at 1,000 rows the hidden table took 2-3.5 s of a chart's first draw
// on the Android emulator and the iOS simulator, against 50-100 ms for the
// chart without it (docs/measurements/charts-scale.md). A reader turning
// VoiceOver or TalkBack on over a chart already drawn gets the table then.

import { useEffect, useState } from 'react'
import { AccessibilityInfo, Platform, Text, View, type ViewStyle } from 'react-native'
import type { ChartBoxComponentProps } from './charts.tsx'

export type ChartBoxProps = ChartBoxComponentProps

const VISUALLY_HIDDEN: ViewStyle = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
}

/** Each accessibility action as the key it stands for. */
const NATIVE_KEYS: Record<string, string> = {
  increment: 'ArrowRight',
  decrement: 'ArrowLeft',
  activate: 'Enter',
  escape: 'Escape',
}

/**
 * Whether a screen reader is running. Read asynchronously, so it counts as
 * no until the answer arrives: the chart draws first, and the table follows
 * for a reader who has one.
 */
function useScreenReader(): boolean {
  const [running, setRunning] = useState(false)
  useEffect(() => {
    let live = true
    AccessibilityInfo.isScreenReaderEnabled()
      .then((value) => {
        if (live) setRunning(value)
      })
      // Unknown is read as no: the summary is still there, and `showTable`
      // still draws the table.
      .catch(() => {})
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setRunning)
    return () => {
      live = false
      subscription.remove()
    }
  }, [])
  return running
}

export function ChartBox({
  width,
  height,
  children,
  table,
  summary,
  showTable = false,
  interaction,
}: ChartBoxProps) {
  const [measured, setMeasured] = useState<number | undefined>(undefined)
  const reading = useScreenReader()
  const resolved = width ?? measured
  const { label, announcement } = interaction
  const android = Platform.OS === 'android'
  return (
    <View style={{ width: width ?? '100%' }}>
      <View
        accessible
        accessibilityRole="adjustable"
        // Android's BaseViewManager joins the label and any value text into
        // one contentDescription, then clears it entirely when the value is
        // removed. Compose the same description ourselves so releasing a
        // pointer on the plot restores its name. Keep the separate iOS value.
        accessibilityLabel={android && announcement ? `${label}, ${announcement}` : label}
        accessibilityValue={!android && announcement ? { text: announcement } : undefined}
        accessibilityActions={[
          { name: 'increment' },
          { name: 'decrement' },
          // Into and out of a level, as Enter and Escape do on Web.
          ...(interaction.levels ? [{ name: 'activate' }, { name: 'escape' }] : []),
        ]}
        onAccessibilityAction={(event) => {
          interaction.onKey(NATIVE_KEYS[event.nativeEvent.actionName] ?? '')
        }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(event) => {
          if (resolved !== undefined)
            interaction.onPointer(
              event.nativeEvent.locationX,
              event.nativeEvent.locationY,
              resolved,
            )
        }}
        onResponderMove={(event) => {
          if (resolved !== undefined)
            interaction.onPointer(
              event.nativeEvent.locationX,
              event.nativeEvent.locationY,
              resolved,
            )
        }}
        onResponderRelease={() => interaction.onLeave()}
        onResponderTerminate={() => interaction.onLeave()}
        style={{ width: '100%', height }}
        onLayout={
          width === undefined
            ? (event) => {
                const next = Math.floor(event.nativeEvent.layout.width)
                setMeasured((previous) => (previous === next ? previous : next))
              }
            : undefined
        }
      >
        {resolved !== undefined && resolved > 0 ? children(resolved) : null}
      </View>
      <View style={showTable ? undefined : VISUALLY_HIDDEN}>
        <Text>{summary}</Text>
        {showTable || reading ? table : null}
      </View>
    </View>
  )
}

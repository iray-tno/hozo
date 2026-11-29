import { View } from '@hozo/core'
import { useRef } from 'react'
import { I18nManager, type LayoutChangeEvent, View as NativeView } from 'react-native'

type Sample = 'physical' | 'logical' | 'authored' | 'nativePhysical'

export function RtlLayoutProbe() {
  const boxes = useRef<Partial<Record<Sample, { x: number; width: number }>>>({})
  const record = (sample: Sample) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout
    boxes.current[sample] = { x, width }
    if (Object.keys(boxes.current).length !== 4) return
    console.info(
      `[hozo-rtl-layout] ${JSON.stringify({
        rtl: I18nManager.isRTL,
        swap: I18nManager.doLeftAndRightSwapInRTL,
        boxes: boxes.current,
      })}`,
    )
  }
  const child = { height: 24, backgroundColor: '#0891b2' }
  return (
    <NativeView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 }}>
      <View className="w-[200px] pl-4">
        <NativeView style={child} onLayout={record('physical')} />
      </View>
      <View className="w-[200px] ps-4">
        <NativeView style={child} onLayout={record('logical')} />
      </View>
      <View className="w-[200px] px-8" style={{ paddingRight: 99 }}>
        <NativeView style={child} onLayout={record('authored')} />
      </View>
      {/* The demo theme uses 0.2rem per spacing step: pl-4 is 12.8 dp.
          This raw RN edge should flip, proving that Yoga actually swapped. */}
      <NativeView style={{ width: 200, paddingLeft: 12.8 }}>
        <NativeView style={child} onLayout={record('nativePhysical')} />
      </NativeView>
    </NativeView>
  )
}

// A screen `expo-template.yml` adds to the template, to measure on a device
// what the platform variants and the safe-area classes became. It is not in
// the template itself, which names published versions.
//
// Each class is written out, because an inset cannot be read by a class that
// is put together at run time.
import { ScrollView, Text, View } from '@hozo/core'
import { Button } from '@hozo/ui'
import { Stack } from 'expo-router'
import { useState } from 'react'
import { I18nManager, type LayoutChangeEvent, type LayoutRectangle } from 'react-native'
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context'

/**
 * Insets of its own for the sides, which are 0 on a phone held upright. With a
 * box of 16 in one of 96, they must not add up to 80: a box put at the wrong
 * side would then measure the same.
 */
const SIDES = { top: 10, right: 20, bottom: 20, left: 50 }
const BOX = 96

/** The space left on each side of a box, as top, right, bottom, left. */
const spaceAround = ({ x, y, width, height }: LayoutRectangle, across: number, down: number) =>
  [y, across - x - width, down - y - height, x].join()

type On = (name: string) => (event: LayoutChangeEvent) => void

function Insets({ on }: { on: On }) {
  return (
    <>
      <View className="h-24 w-24 bg-blue-300 pt-safe">
        <View className="flex-1 bg-blue-700" onLayout={on('pt-safe')} />
      </View>
      <View className="h-24 w-24 bg-blue-300 pb-safe">
        <View className="flex-1 bg-blue-700" onLayout={on('pb-safe')} />
      </View>
      <View className="h-24 w-24 bg-blue-300 p-safe">
        <View className="flex-1 bg-blue-700" onLayout={on('p-safe')} />
      </View>
      <View className="h-24 w-24 bg-blue-300 p-safe-or-4">
        <View className="flex-1 bg-blue-700" onLayout={on('p-safe-or-4')} />
      </View>
      <View className="h-24 w-24 bg-blue-300 pt-safe-offset-4">
        <View className="flex-1 bg-blue-700" onLayout={on('pt-safe-offset-4')} />
      </View>
      <View className="h-24 w-24 bg-blue-300">
        <View className="mt-safe flex-1 bg-blue-700" onLayout={on('mt-safe')} />
      </View>
    </>
  )
}

function Sides({ on }: { on: On }) {
  return (
    <>
      <View className="h-24 w-24 bg-green-300 ps-safe">
        <View className="flex-1 bg-green-700" onLayout={on('ps-safe')} />
      </View>
      <View className="h-24 w-24 bg-green-300 pe-safe-offset-2">
        <View className="flex-1 bg-green-700" onLayout={on('pe-safe-offset-2')} />
      </View>
      <View className="h-24 w-24 bg-green-300">
        <View className="ms-safe flex-1 bg-green-700" onLayout={on('ms-safe')} />
      </View>
      <View className="h-24 w-24 bg-green-300">
        <View className="absolute start-safe h-4 w-4 bg-green-700" onLayout={on('start-safe')} />
        <View className="absolute end-safe bottom-0 h-4 w-4 bg-black" onLayout={on('end-safe')} />
      </View>
    </>
  )
}

export default function SafeArea() {
  const insets = useSafeAreaInsets()
  const [root, setRoot] = useState({ width: 0, height: 0 })
  const [safe, setSafe] = useState<LayoutRectangle>()
  const [boxes, setBoxes] = useState<Record<string, string>>({})
  const [forced, setForced] = useState(false)

  const record = (name: string, value: string) =>
    setBoxes((current) => (current[name] === value ? current : { ...current, [name]: value }))
  const inBox: On =
    (name) =>
    ({ nativeEvent: { layout } }) =>
      record(name, spaceAround(layout, BOX, BOX))
  const height: On =
    (name) =>
    ({ nativeEvent: { layout } }) =>
      record(name, String(layout.height))

  const report = [
    'measured',
    `rtl=${I18nManager.isRTL}`,
    `root=${root.width},${root.height}`,
    `insets=${[insets.top, insets.right, insets.bottom, insets.left].join()}`,
    ...(safe ? [`inset-safe=${spaceAround(safe, root.width, root.height)}`] : []),
    ...Object.entries(boxes).map(([name, value]) => `${name}=${value}`),
  ].join(' ')

  return (
    <View
      className="flex-1 bg-white"
      onLayout={({ nativeEvent: { layout } }) =>
        setRoot({ width: layout.width, height: layout.height })
      }
    >
      <Stack.Screen options={{ headerShown: false }} />
      {/* Its red edge is the safe area, for the screenshot. There from the first
          render: mounted once the root was measured, it was drawn on iOS but its
          onLayout never came. */}
      <View
        className="absolute top-safe right-safe bottom-safe left-safe border-2 border-red-600"
        onLayout={({ nativeEvent: { layout } }) => setSafe(layout)}
      />
      <View
        className="absolute top-0 left-0 h-screen-safe w-1"
        onLayout={height('h-screen-safe')}
      />
      <View
        className="absolute top-0 left-0 min-h-screen-safe w-1"
        onLayout={height('min-h-screen-safe')}
      />
      <View
        className="absolute top-0 left-0 h-[3000px] max-h-screen-safe w-1"
        onLayout={height('max-h-screen-safe')}
      />
      <ScrollView className="mt-safe mb-safe flex-1">
        <View className="gap-2 p-3">
          <Text className="text-xs text-black">{report}</Text>
          <Button
            onPress={() => {
              I18nManager.forceRTL(true)
              setForced(true)
            }}
          >
            {forced ? 'Restart to read right to left' : 'Read right to left'}
          </Button>
          <View className="flex-row flex-wrap gap-1">
            <Insets on={inBox} />
            <SafeAreaInsetsContext.Provider value={SIDES}>
              <Sides on={inBox} />
            </SafeAreaInsetsContext.Provider>
            <View className="h-24 w-24 bg-orange-300 p-2 android:pt-5 ios:pt-6 native:pl-4 web:p-10">
              <View className="flex-1 bg-orange-700" onLayout={inBox('variants')} />
            </View>
            <View className="h-24 w-24 bg-orange-300 not-ios:pt-5 not-android:pb-6">
              <View className="flex-1 bg-orange-700" onLayout={inBox('not-variants')} />
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  )
}

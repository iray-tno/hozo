import { Image, Pressable, Text, View } from '@hozo/core'
import { useEffect, useState } from 'react'

function CustomBadge() {
  return <Text>badge</Text>
}

function formatClock(n: number) {
  return `${n}:00`
}

export function HooksNegativeWidget({ initial }: { initial: number }) {
  const [count, setCount] = useState(initial)
  useEffect(() => {
    setCount(initial)
  }, [initial])
  return (
    <View className="p-4">
      <Pressable onPress={() => setCount(count + 1)}>
        <Text>{count}</Text>
      </Pressable>
    </View>
  )
}

export function ForeignAndHelperNegativeWidget({ hour }: { hour: number }) {
  return (
    <View className="p-4">
      <Text>{formatClock(hour)}</Text>
      <CustomBadge />
      <Image src="https://example.com/icon.png" className="w-8 h-8" />
    </View>
  )
}

export function ImperativeMutationNegativeWidget({ label }: { label: string }) {
  let copy = label
  copy = `${copy}!`
  return (
    <View className="p-4">
      <Text>{copy}</Text>
    </View>
  )
}

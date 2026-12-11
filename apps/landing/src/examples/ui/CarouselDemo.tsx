import { Text, View } from '@hozo/core'
import { Carousel } from '@hozo/ui'
import { useState } from 'react'

const tips = [
  { title: 'Name the carousel', body: 'Say what the slides are. A reader hears this name first.' },
  {
    title: 'Keep every slide reachable',
    body: 'Previous and next work by keyboard and by screen reader.',
  },
  {
    title: 'Let people set the pace',
    body: 'Nothing moves on its own, so nobody loses their place.',
  },
]

export function CarouselDemo() {
  const [index, setIndex] = useState(0)
  return (
    <View className="gap-3">
      <Carousel accessibilityLabel="Carousel tips" index={index} onIndexChange={setIndex} picker>
        {tips.map((tip) => (
          <View key={tip.title} className="gap-1">
            <Text className="text-base font-semibold text-hozo-text">{tip.title}</Text>
            <Text className="text-sm text-hozo-text-body">{tip.body}</Text>
          </View>
        ))}
      </Carousel>
      <Text className="text-sm text-hozo-text-body">Showing tip {index + 1}</Text>
    </View>
  )
}

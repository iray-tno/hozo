// `@hozo/ui`'s Carousel (#2657): slides one at a time. A reader hears the
// carousel's name, previous (disabled on the first slide), next, and then
// only the slide shown, named "1 of 3" -- the others are hidden, not just
// off to the side.

import { Text, View } from '@hozo/primitives'
import { Carousel } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

function Tips({ picker = false }: { picker?: boolean }) {
  return (
    <View className="max-w-xl w-full bg-hozo-surface p-6">
      <Carousel accessibilityLabel="Carousel tips" picker={picker}>
        <Text className="text-sm text-hozo-text-body">Name the carousel.</Text>
        <Text className="text-sm text-hozo-text-body">Keep every slide reachable.</Text>
        <Text className="text-sm text-hozo-text-body">Let people set the pace.</Text>
      </Carousel>
    </View>
  )
}

const meta = {
  title: 'UI/Carousel',
} satisfies Meta

export default meta

export const Default: StoryObj = { render: () => <Tips /> }

// With a button per slide after the slides: a reader hears "Choose a slide",
// then "Slide 1 of 3, current" and the other two.
export const WithPicker: StoryObj = { render: () => <Tips picker /> }

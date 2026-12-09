// `@hozo/ui`'s Breadcrumb: a navigation landmark holding the parent links
// and the current page, which is a label rather than a link. The separators
// are decorative, so a reader hears the links and the page, not the slashes.

import { View } from '@hozo/primitives'
import { Breadcrumb } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

interface TrailProps {
  ancestors: { label: string; href: string }[]
  current: string
  /** A narrow frame, to show the trail wrapping rather than being cut. */
  narrow?: boolean
}

function Trail({ ancestors, current, narrow = false }: TrailProps) {
  return (
    <View className={narrow ? 'w-64 bg-hozo-surface p-6' : 'max-w-xl w-full bg-hozo-surface p-6'}>
      <Breadcrumb
        accessibilityLabel="Documentation hierarchy"
        ancestors={ancestors}
        current={current}
      />
    </View>
  )
}

const meta = {
  title: 'UI/Breadcrumb',
  component: Trail,
} satisfies Meta<typeof Trail>

export default meta

export const Default: StoryObj<typeof meta> = {
  args: {
    ancestors: [
      { label: 'Docs', href: '/docs/' },
      { label: 'Components', href: '/docs/components/' },
    ],
    current: 'Breadcrumb',
  },
}

/** A deep trail in a narrow frame: it wraps and keeps every link. */
export const Wrapping: StoryObj<typeof meta> = {
  args: {
    ancestors: [
      { label: 'Docs', href: '/docs/' },
      { label: 'Reference', href: '/docs/reference/' },
      { label: 'Typography and fonts', href: '/docs/reference/typography-and-fonts/' },
      { label: 'Line breaks', href: '/docs/reference/typography-and-fonts/#line-breaks' },
    ],
    current: 'LineBreak and whitespace',
    narrow: true,
  },
}

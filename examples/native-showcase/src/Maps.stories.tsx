import { MapDemo } from '@hozo/example-showcase/maps'
import type { Meta, StoryObj } from '@storybook/react-native'
import { withStillScene } from './scene.tsx'

const meta = {
  title: 'Maps/Map',
  component: MapDemo,
  decorators: [withStillScene],
} satisfies Meta<typeof MapDemo>
export default meta
export const Default: StoryObj<typeof meta> = {}

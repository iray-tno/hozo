import { MapDemo } from '@hozo/example-showcase/maps'
import type { Meta, StoryObj } from '@storybook/react-vite'
import 'maplibre-gl/dist/maplibre-gl.css'

const meta = {
  title: 'Maps/Map',
  component: MapDemo,
} satisfies Meta<typeof MapDemo>
export default meta
export const Default: StoryObj<typeof meta> = {}

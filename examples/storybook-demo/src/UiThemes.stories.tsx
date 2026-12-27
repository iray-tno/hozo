import type { Meta, StoryObj } from '@storybook/react-vite'
import { ThemeGalleryScreen } from '../../../apps/landing/src/examples/guides/ThemeGalleryScreen.tsx'
import {
  GALLERY_THEMES,
  type GalleryThemeId,
  themeCssVariables,
} from '../../../apps/landing/src/themes/index.ts'

function ThemedGalleryStory({ themeId }: { themeId: GalleryThemeId }) {
  const theme = GALLERY_THEMES.find((entry) => entry.id === themeId)
  if (!theme) throw new Error(`Unknown gallery theme: ${themeId}`)
  return (
    <div style={themeCssVariables(theme, 'system')}>
      <ThemeGalleryScreen headingLevel={2} />
    </div>
  )
}

const meta = {
  title: 'UI/Themes',
  component: ThemedGalleryStory,
} satisfies Meta<typeof ThemedGalleryStory>

export default meta
type Story = StoryObj<typeof meta>

export const Timber: Story = { args: { themeId: 'timber' } }
export const Forest: Story = { args: { themeId: 'forest' } }
export const Ocean: Story = { args: { themeId: 'ocean' } }
export const Rose: Story = { args: { themeId: 'rose' } }
export const Graphite: Story = { args: { themeId: 'graphite' } }
export const Dusk: Story = { args: { themeId: 'dusk' } }

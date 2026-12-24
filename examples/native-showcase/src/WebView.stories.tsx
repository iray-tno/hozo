import { WebViewDemo } from '@hozo/example-showcase/webview'
import type { Meta, StoryObj } from '@storybook/react-native'
import { withScene } from './scene.tsx'

const meta = {
  title: 'Media/WebView',
  component: WebViewDemo,
  decorators: [withScene],
} satisfies Meta<typeof WebViewDemo>
export default meta
export const Default: StoryObj<typeof meta> = {}

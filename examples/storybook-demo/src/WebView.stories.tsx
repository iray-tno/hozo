import { WebViewDemo } from '@hozo/example-showcase/webview'
import type { Meta, StoryObj } from '@storybook/react-vite'

const meta = {
  title: 'Media/WebView',
  component: WebViewDemo,
} satisfies Meta<typeof WebViewDemo>

export default meta

export const Default: StoryObj<typeof meta> = {}

import { WebViewDemo } from '@hozo/example-showcase/webview'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { withScene } from './scene.tsx'

/**
 * With a label once the page has loaded, for the device walk to wait for: the
 * frame is on screen before its page, and was captured empty.
 */
function LoadedWebView() {
  const [loaded, setLoaded] = useState(false)
  return (
    <>
      {loaded && (
        <View accessible accessibilityLabel="Web page loaded" style={{ width: 1, height: 1 }} />
      )}
      <WebViewDemo onLoad={() => setLoaded(true)} />
    </>
  )
}

const meta = {
  title: 'Media/WebView',
  component: LoadedWebView,
  decorators: [withScene],
} satisfies Meta<typeof LoadedWebView>
export default meta
export const Default: StoryObj<typeof meta> = {}

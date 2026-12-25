// Embedded web content: a named, lazily loaded frame. A reader hears its
// title before deciding to enter it, and `onMessage` hears only the page in
// this frame -- here, a button inside it posting a message out.

import { View } from '@hozo/primitives'
import { Heading, Paragraph } from '@hozo/typography'
import { WebView } from '@hozo/webview'
import { useState } from 'react'

// `react-native-webview` gives the page `ReactNativeWebView`, which takes text;
// a browser's frame posts to its parent.
const PAGE = `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"></head>
<body style="font-family: system-ui; margin: 16px">
<p>This page lives inside the frame.</p>
<button type="button" onclick="send({ greeting: 'hello from the frame' })">Send a message</button>
<script>
function send(message) {
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message))
  else parent.postMessage(message, '*')
}
</script>
</body></html>`

export function WebViewDemo({ onLoad }: { onLoad?: () => void }) {
  const [last, setLast] = useState('nothing yet')
  return (
    <View className="max-w-xl space-y-6 rounded-2xl bg-white p-8">
      <View className="space-y-2">
        <Heading level={1} className="text-2xl font-bold text-slate-900">
          WebView
        </Heading>
        <Paragraph className="text-slate-700">Last message: {last}</Paragraph>
      </View>
      <WebView
        srcDoc={PAGE}
        title="Embedded example page"
        onLoad={onLoad}
        onMessage={({ data }) => setLast(JSON.stringify(data))}
        className="h-40 w-full rounded-lg border border-slate-300"
      />
    </View>
  )
}

---
title: "WebView"
description: "Embed accessible web content on Web and React Native with @hozo/webview."
---

`@hozo/webview` embeds external or sandboxed web content inside a Hozo application: an `<iframe>` on the Web and `react-native-webview` on React Native.

```sh
pnpm add @hozo/webview
# On React Native when embedding in-app web views:
npx expo install react-native-webview
```

```tsx
import { WebView } from '@hozo/webview'

export function HelpFrame() {
  return (
    <WebView
      src="https://example.com/help"
      title="Help centre"
      className="h-96 w-full"
    />
  )
}
```

## Contract and guarantees

- **Both:** supply a `title` that tells the reader what they are entering. It is the iframe title on Web and the accessibility label on Native.
- **Web:** the iframe loads lazily. `sandbox`, `allow`, and `referrerPolicy` apply to the iframe, not the Native host.
- **Native:** when `react-native-webview` is not installed, Hozo warns and offers an accessible link to `src` in the system browser. A `srcDoc`-only embed has no URL to fall back to. Neither fallback runs the embedded message bridge.

For an interactive embed, see [WebView messaging](./messaging/) for the sender
and receiver code and what can be verified on each platform.

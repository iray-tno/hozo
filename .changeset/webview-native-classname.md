---
"@hozo/webview": patch
---

`WebView` now draws its `className` on React Native. It was dropped, so `className="h-96 w-full"` gave a web view with no height. A height in `style` was lost too, in a parent sized by its content. Both now size a box that the web view fills.

---
'@hozo/primitives': patch
---

On React Native, the `onPress` event type of `Link` now includes `preventDefault()`. Calling it stops the link from opening, as it does on the Web. React Native's press event already had this method; only the type left it out.

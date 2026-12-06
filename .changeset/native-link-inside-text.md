---
'@hozo/primitives': patch
---

On React Native, a `Link` inside text is now a nested `Text` with the link role instead of a `Pressable`. It wraps with the line, and both platforms list it as a link of that text. A nested `Text` has no hover or focus, so state styles are read at rest there (decision 016).

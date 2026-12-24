---
"@hozo/compiler": minor
"@hozo/ui": minor
---

On React Native, `inline-flex` no longer sets `alignSelf: 'flex-start'`. That overrode the parent, so a `Button` inside `items-center` sat at the start instead of the centre, and in a plain column it was as wide as its text where the Web stretched it. The parent now places it, as in a browser.

`Button`, `Badge`, `Chip`, `SegmentedControl` and the other `inline-flex` components become as wide as a plain column on React Native. To keep one at its own width, add `self-start`, which does the same on both platforms.

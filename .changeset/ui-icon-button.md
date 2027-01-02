---
"@hozo/ui": minor
"@hozo/svg": minor
---

`Button` takes an `icon`, with `iconPosition` (`start`, `end` or `top`) and `shape="pill"`. It sets the icon's size and spacing and hides it from screen readers. `IconButton` is new: a button that is only an icon, in `Button`'s tones and heights, square or round, whose `accessibilityLabel` is required.

On React Native, an `Icon` with no `color` has the text colour of the Hozo button or `View` around it, as on the Web. It was black.

---
"@hozo/ui": minor
"@hozo/svg": minor
---

**Breaking:** on React Native, `@hozo/ui` now needs `react-native-svg` 15.9.0 or newer. Install it with `npx expo install react-native-svg`, or your package manager and `npx pod-install`, and rebuild the app. Without it Metro cannot resolve `react-native-svg`. The Web needs nothing new.

`Button` takes an `icon`, with `iconPosition` (`start`, `end` or `top`) and `shape="pill"`: `<Button icon={Save}>Save</Button>`, where `Save` is from `lucide` or any data of that shape, or an element. It sets the icon's size and spacing and hides it from screen readers. `IconButton` is new: a button that is only an icon, in `Button`'s tones and heights, square or round, whose `accessibilityLabel` is required.

On React Native, an `Icon` with no `color` has the text colour of the Hozo button or `View` around it, as on the Web. It was black.

A `neutral` `Button` is as tall as the others, 44px or 36px. Its border made it 2px taller.

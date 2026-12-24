---
"@hozo/compiler": minor
"@hozo/engine": minor
"@hozo/ui": minor
---

On React Native, `flex` and `inline-flex` with no direction now lay out the children of a `Button` or a `Link` in a row, as a browser does for `<button>` and `<a>`. They were stacked, so an icon stood above its label, `@hozo/ui`'s `Button` included.

To keep a column, add `flex-col`, which means the same on both platforms. `Pressable` and the other boxes are still columns.

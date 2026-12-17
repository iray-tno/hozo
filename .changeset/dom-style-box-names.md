---
"@hozo/engine": patch
---

On the Web, `paddingVertical`, `paddingHorizontal`, `marginVertical` and `marginHorizontal` in a React Native style now give the padding and margin they name. Before, the browser ignored them. `start`, `end`, `paddingStart`, `borderTopStartRadius` and the other start and end names work too, a numeric `lineHeight` is a length in pixels rather than a multiple of the font size, and `writingDirection` sets the text direction.

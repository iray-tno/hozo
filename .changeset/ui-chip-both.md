---
'@hozo/ui': patch
'@hozo/patterns': patch
'@hozo/compiler': patch
---

A `Chip` with a remove button now looks chosen when it is, and disabled when it is, on the Web and React Native. Before, both looked like any other chip. On the Web, the part with the label also has a focus ring of its own, and it reaches the edge of the chip: a click beside the label used to do nothing.

For a look of your own on such a chip, `has-aria-pressed:` and `has-disabled:` now work on React Native as they do on the Web. The element with `className` is a row round the two buttons, so `aria-pressed:` and `disabled:` do not match it.

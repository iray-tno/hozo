---
'@hozo/compiler': patch
---

A colour in brackets is now the colour of a shadow: `shadow-lg shadow-[#f00]`, and the same with `inset-shadow-[…]`, `drop-shadow-[…]` and `text-shadow-[…]`. It was read as a whole shadow, so on the Web the element lost the shadow it had, and React Native reported the class as Web-only. A shadow in brackets takes a colour from another class as well, however its own colour is written: `shadow-[0_0_4px_#000] shadow-red-500` stayed black. Several drop shadows in one class (`drop-shadow-[0_1px_2px_red,0_2px_4px_blue]`) are now drawn. On the Web they came out as CSS that no browser accepts, and React Native reported the class as not available.

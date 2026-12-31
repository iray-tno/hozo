---
'@hozo/compiler': minor
---

`max-w-prose`, `max-w-[60ch]` and the other sizes in `ch` are drawn on React Native, where they were refused. A `ch` is taken as half the element's font size, as CSS does when it cannot measure the font's `0`, so the width can be some 10 to 20 percent from the Web's. The new `CHARACTER_WIDTH_ESTIMATED` hint says which width was used.

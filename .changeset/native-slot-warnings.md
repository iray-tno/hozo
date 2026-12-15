---
'@hozo/compiler': patch
---

On React Native, the compiler warns about what a pattern's secondary class slot
(`scrimClassName`, `itemClassName`, …) drops: a backdrop blur, a transition, a
grid, `h-dvh` and the other utilities `className` already reports. They compiled
to nothing without a word. These are warnings, not errors, so a build that passed
still passes.

`leading-tight` and `tracking-wide` beside a `text-*` size now work in those
slots, as they do in `className`.

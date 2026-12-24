---
"@hozo/canvas": minor
---

On the Web, a Canvas now draws a ring around the shape the keyboard has reached. The shape's button is visually hidden, so its own ring was never on screen and a person pressing Tab could not see where they were.

An app that already marks the active shape from `onActiveChange` can turn the ring off with `focusRing={false}`.

---
"@hozo/canvas": patch
"@hozo/three": minor
---

Pause `ThreeCanvas` `frameloop="always"` automatically on the Web while the canvas is scrolled out of the viewport or the document is hidden. Resuming delivers `delta = 0` on the first frame and excludes paused time from `elapsed`, leaving `frameloop="demand"` and `invalidate()` unchanged. Added an optional Web-only `onVisibilityChange` callback to `@hozo/canvas` so the portable `ThreeCanvas` shares the same behaviour.

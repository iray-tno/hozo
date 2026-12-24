---
"@hozo/canvas": patch
---

A Canvas shape now always calls `onActiveChange` with `undefined` when it stops being active. A handler written inline that set state was not told, because rendering again forgot which shape was active, so a tooltip or a highlight stayed on screen.

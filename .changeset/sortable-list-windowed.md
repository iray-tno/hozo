---
"@hozo/behaviors": patch
"@hozo/patterns": patch
---

Add windowed vertical `SortableList` support via `rowHeight` and `overscan` props (and O(1) window geometry helpers in `@hozo/behaviors`), keeping mounted DOM and React Native views bounded while pinning the active row across auto-scroll, keyboard moves, and screen-reader actions.

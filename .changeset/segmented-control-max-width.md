---
'@hozo/ui': patch
---

`SegmentedControl` is no longer wider than its container. Its segments were meant to shrink rather than push the strip past its container, but the strip took its content's width with nothing capping it, so three labels in a phone header pushed a 320px page 2px past the screen. The strip now has `max-w-full`; at its natural width nothing changes.

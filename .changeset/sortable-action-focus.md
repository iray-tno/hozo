---
'@hozo/patterns': patch
---

Moving a `SortableList` row on Native by a screen reader's actions keeps the
screen reader on that row. With TalkBack, a move up left it on the first thing
on the screen, so the row could not be moved again without finding it.

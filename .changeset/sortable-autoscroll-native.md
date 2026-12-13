---
'@hozo/patterns': minor
---

`SortableList` takes `scrollRef`, the ref of the `ScrollView` it is in. With it,
dragging a row near the view's edge scrolls it on Native, as the Web already
does on its own. The Web accepts the prop and ignores it.

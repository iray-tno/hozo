---
'@hozo/patterns': minor
---

On Native, `SortableList` takes `layout="horizontal"` and `layout="grid"` as
on the Web. A horizontal list scrolls the horizontal `ScrollView` passed as
`scrollRef`, and outside a vertical list the screen reader's actions read
"Move earlier", "Move later", "Move to start" and "Move to end".

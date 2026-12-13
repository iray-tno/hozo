---
'@hozo/behaviors': minor
'@hozo/patterns': minor
---

On Web, dragging a `SortableList` row near the edge of the box it scrolls in,
or of the window, scrolls it, so a row can reach any position in a list longer
than what is visible. It scrolls faster the nearer the pointer is to the edge
and stops where the list ends. A row also stays under the pointer when the list
is scrolled with the wheel during a drag. `@hozo/behaviors` exports the speed
as `sortableScrollSpeed`.

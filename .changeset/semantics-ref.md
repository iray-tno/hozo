---
'@hozo/semantics': patch
---

The semantic primitives (`ListItem`, `List`, `Section`, `Article`, …) now accept `ref`, handed to the element they render, as `View` does: a sortable row's `setNodeRef`, a roving-focus list's item refs and scroll-into-view work without dropping to a native `<li>`. The compiled element already carried the ref; TypeScript now accepts it, and the uncompiled components pass it on.

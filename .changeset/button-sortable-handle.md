---
'@hozo/primitives': patch
---

`Button` on the Web now forwards `onPointerDown`, `aria-roledescription`, `aria-pressed` and `aria-current`, so a dnd-kit sortable handle (`{...attributes} {...listeners}`) announces as sortable and starts a pointer drag, and a list of selectable buttons can mark the open row with `aria-current`. The compiled element already kept them; the uncompiled `Button`, which a spread stays as, dropped them. React Native accepts and drops them, as it does `aria-controls`.

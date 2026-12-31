---
'@hozo/compiler': patch
'@hozo/tailwind': patch
---

Read the class names Tailwind 4 still compiles but no longer lists: `flex-grow`, `flex-shrink-0`, `break-words`, `overflow-ellipsis`, `decoration-slice`, `bg-left-top`, `object-left-top` and the like. On React Native they were dropped without a word. `grow-3`, `shrink-2` and `aspect-4/3` are read as well.

`max-w-screen-md` is read too, as the width of the project's `--breakpoint-md`.

`TAILWIND_ORDER_AS_WRITTEN` is no longer reported for two classes under one arbitrary variant that are already in Tailwind's order, as in `[&>a]:p-1 [&>a]:ps-3`; a `Chip` from `@hozo/ui` gave that warning twice in every app.

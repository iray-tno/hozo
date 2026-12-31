---
'@hozo/compiler': patch
'@hozo/tailwind': patch
---

`md:`, `max-md:` and `container` follow the project's own `--breakpoint-*`, on Web and React Native. A project with `--breakpoint-md: 40rem` had `md:` switch at Tailwind's 768px, with no warning.

A breakpoint the project adds, such as `3xl:`, is compiled too, also from a class list resolved at run time on Web, and `container` stops at it.

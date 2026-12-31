---
'@hozo/compiler': patch
'@hozo/tailwind': patch
---

`md:`, `max-md:` and `container` follow the project's own `--breakpoint-*`, on Web and React Native. A project with `--breakpoint-md: 40rem` had `md:` switch at Tailwind's 768px, with no warning.

A class under a breakpoint the project adds, such as `3xl:p-4`, is reported on React Native, where it was dropped without a word.

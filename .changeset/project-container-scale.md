---
'@hozo/compiler': patch
'@hozo/tailwind': patch
---

`max-w-md`, `basis-md`, `columns-md`, `@md:` and the other names on the container scale follow the project's own `--container-*`, on Web and React Native. A project with `--container-md: 10rem` got Tailwind's 448px, with no warning.

A class that names a container size the project adds, such as `max-w-page` or `@page:p-4`, is reported on React Native, where it was dropped without a word.

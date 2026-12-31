---
'@hozo/compiler': patch
'@hozo/tailwind': patch
---

`max-w-md`, `basis-md`, `columns-md`, `@md:` and the other names on the container scale follow the project's own `--container-*`, on Web and React Native. A project with `--container-md: 10rem` got Tailwind's 448px, with no warning.

A size the project adds is compiled too, such as `max-w-page` and `@page:p-4`. One that is not a number of pixels, such as `--container-md: 60ch`, is used as written on Web. On React Native a size in `ch` is estimated from the font size, and one nothing can resolve there is refused, as every size in `ch` is for `@md:`.

---
'@hozo/next': patch
'@hozo/a2ui': patch
---

`next build` no longer stops on two type errors in a new `create-next-app` project. `withHozo` accepts a config annotated `NextConfig`, as `create-next-app` writes it, and the source of `@hozo/a2ui/catalog` type-checks with TypeScript 5.

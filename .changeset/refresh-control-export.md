---
'@hozo/primitives': patch
'@hozo/core': patch
---

`RefreshControl` can be imported from `@hozo/core`, as the documentation says. Only `HozoRefreshControl` was exported. A compiled app worked, because the compiler replaces the import, but TypeScript refused the name and code Hozo does not compile got `undefined`.

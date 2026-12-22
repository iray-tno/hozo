---
'@hozo/compiler': minor
---

`hozo manifest --sources` reads control names through `memo` and `forwardRef` from `react`, through another name for the same component, and through the package's own `export * from`. A re-export from a directory (`export { Field } from './parts'`) no longer stops `hozo manifest` with `EISDIR`.

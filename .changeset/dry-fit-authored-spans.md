---
'@hozo/compiler': patch
'@hozo/migration-audit': patch
---

`hozo dry-fit` now reports the original line, column and snippet for diagnostics on intact source ranges after import and Canvas rewrites. Spans that cross generated code stay unmapped.

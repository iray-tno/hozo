---
'@hozo/a2ui': patch
'@hozo/cli': patch
---

Deduplicate `exportCatalogJsonSchema` output with JSON Schema 2020-12 `$defs` / `$ref` via Zod 4's multi-schema registry (shrinking the 19-component `@hozo/ui` catalog schema by ~79%, from ~101 KB to ~21 KB), and dereference/subset `$defs` in `hozo spec a2ui`.

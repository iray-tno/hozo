---
'@hozo/a2ui': minor
---

Functions now belong to a catalog. `defineA2uiCatalog`, `extendA2uiCatalog` and the schema-only catalogs take a `functions` table, a call can name another registered catalog with `catalogId`, and an action can run a function with `functionCall`. A catalog without a table keeps Hozo's nine functions.

`FunctionCallSchema` on its own now checks only the shape of a call. The store checks the name and arguments against the catalog when a message arrives, and reports them as `VALIDATION_FAILED` as before. `A2uiAction` is now a union of `event` and `functionCall`, and a custom function's `run` receives a second argument.

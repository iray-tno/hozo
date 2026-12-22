---
'@hozo/a2ui': minor
---

Read A2UI messages as v1.0 and v0.9.1 write them. These were refused before, even with Hozo's own catalog: v1.0's `@checks`, checks without a `message`, `@index`, and `createSurface.metadata`; v0.9.1's `{ call, args }` functions and `createSurface.theme`. Replies and errors now carry the version of the surface they answer, where they always said `1.0`.

`checks` is still accepted in both versions, but the exported schema now tells agents `@checks`. If you read a component's checks from Hozo's Zod schemas or the exported JSON Schema, use the new name. `CheckRule.message` is now optional, and the `version` of a reply is typed as `ProtocolVersion`.

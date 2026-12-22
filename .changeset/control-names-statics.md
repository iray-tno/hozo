---
'@hozo/compiler': minor
---

`hozo manifest --sources` reads a compound component's statics, so a package no longer has to declare `"Form.Field"` itself. `Form.Field = Field`, `Object.assign(Form, { Field })`, `export const Form = Object.assign(Root, { Field })` and `export const Form = { Field }` are read when they are written once at the top level. A component that comes from, or hands its children to, another file of the package is followed there. Regenerating a manifest can add such keys, which compilers older than this release line refuse.

---
'@hozo/compiler': minor
---

A render prop's control is now checked under a member tag as well: `<Acme.Field>` after `import * as Acme` uses the package's `Field` entry, and `<Form.Field>` uses an entry keyed `"Form.Field"`, which a package declares in `package.json`'s `hozo.controlNames` for a compound component's static. A manifest with such a key is refused by an older compiler.

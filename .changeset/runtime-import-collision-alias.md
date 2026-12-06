---
"@hozo/compiler": patch
"@hozo/metro": patch
---

Reconcile Hozo authoring import aliases such as `import { CommandPalette as HozoCommandPalette } from '@hozo/core'` against generated runtime imports instead of failing with `RUNTIME_IMPORT_COLLISION`, and tailor collision guidance when an unrelated import binding collides.

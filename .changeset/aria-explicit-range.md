---
"@hozo/compiler": patch
---

Hozo now warns when a literal `aria-valuenow` falls outside an explicit bound or when `aria-valuemin` exceeds `aria-valuemax`. Both Web and Native accept inclusive endpoints and leave dynamic values alone.

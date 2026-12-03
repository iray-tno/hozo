---
'@hozo/compiler': patch
---

Warn when an explicit, statically known opaque text/background pair is below 3:1 contrast on Web or Native. This conservative first check leaves dynamic styles, inherited colours, state variants, alpha and unsupported paint contexts unassessed; it does not certify WCAG conformance or check the normal-text 4.5:1 requirement.

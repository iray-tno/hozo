---
'@hozo/compiler': patch
---

A package manifest may list 1024 classes, up from 512. `@hozo/ui` is about to pass 512, and a compiler from before this change rejects such a manifest, so update `@hozo/compiler` together with `@hozo/ui`.

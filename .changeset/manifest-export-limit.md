---
'@hozo/compiler': patch
---

A package manifest may list 256 exports, up from 128. `@hozo/ui` is about to pass 128, and a compiler from before this change rejects such a manifest, so update `@hozo/compiler` together with `@hozo/ui`.

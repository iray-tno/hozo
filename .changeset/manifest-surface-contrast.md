---
'@hozo/compiler': patch
'@hozo/ui': patch
'@hozo/vite': patch
'@hozo/metro': patch
'@hozo/next': patch
---

Package manifests now record conservative `surfaceContrast` facts derived from source (self-painted surface containers like `Dialog` and `Card`, and transparent-surface themed text components like `Switch`, `Checkbox`, and `Field`). Vite, Metro, and Next pass these manifests to the compiler so `LOW_CONTRAST_TEXT_ON_SURFACE` catches dark-mode text collisions across component boundaries on both Web and Native.

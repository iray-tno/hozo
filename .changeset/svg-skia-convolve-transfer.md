---
"@hozo/svg": minor
---

Implement `FeConvolveMatrix` (via Skia `MakeMatrixConvolution` with W3C kernel reversal, default divisor/target, `edgeMode`, and `preserveAlpha`) and `FeComponentTransfer` with `FeFuncR`/`G`/`B`/`A` (all five W3C transfer functions compiled to a cached SkSL `RuntimeEffect`) in Hozo's Native Skia SVG filter engine.

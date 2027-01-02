---
"@hozo/three": minor
---

Add opt-in bounded clip-space subdivision (`textureProjection: 'bounded'` and `textureSubdivisionBudget`) on `projectThreeScene` and `ThreeCanvas` to reduce perspective texture distortion on oblique meshes within a hard triangle budget while preserving the zero-overhead affine path for flat views (#3245).

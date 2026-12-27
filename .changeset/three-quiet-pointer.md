---
'@hozo/three': patch
---

`ThreeCanvas` from `@hozo/three/webgl` and `@hozo/three/webgpu` raycasts the scene for a pointer that moves only when `onObjectActiveChange` is there to hear of it. It did so for every move, also with no callback at all, and with a model of 200,000 triangles each took 8 ms.

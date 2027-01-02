---
'@hozo/three': patch
---

Draw again after the browser restores a lost WebGL context. `@hozo/three/webgl` and `@hozo/three/r3f` stayed blank under `frameloop="demand"`, and `@hozo/three/webgpu` on its WebGL 2 backend stayed blank for good. The last one replaces its renderer, so `onCreated` runs again.

---
'@hozo/three': patch
---

Draw `@hozo/three/webgpu` under React's `StrictMode` in a browser without WebGPU. In development, where `StrictMode` mounts twice, the first mount's renderer took the canvas's WebGL context with it and the surface stayed blank.

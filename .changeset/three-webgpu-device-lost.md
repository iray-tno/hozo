---
'@hozo/three': patch
---

`@hozo/three/webgpu` draws again after the browser loses the WebGPU device, for example when the GPU process restarts. It stayed blank for good. The surface replaces the renderer, so `onCreated` runs again.

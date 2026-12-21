---
"@hozo/nitro-ui": patch
"@hozo/compiler": patch
---

The experimental NitroUI target now follows `nitro-ui-renderer@0.7.0`. That release removed `scaleZ`, so `scale-z-*` is reported with a diagnostic instead of emitted. The bundler plugin's context type also accepts the `target` that 0.7.0 passes.

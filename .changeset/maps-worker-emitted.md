---
'@hozo/maps': patch
'@hozo/vite': patch
---

A bundled `@hozo/maps` map draws its sources again. `maplibre-gl` loads its worker from a file beside its own module, which a bundler does not copy, so a Vite build drew only the map's background. `@hozo/vite` now emits the worker file and hands its URL to `@hozo/maps`, in a build and on the dev server; an app that called `setWorkerUrl` itself keeps its own URL.

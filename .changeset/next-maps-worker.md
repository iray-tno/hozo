---
'@hozo/next': patch
---

`withHozo` gets `@hozo/maps`'s MapLibre worker emitted and hands the map its URL, under webpack and under Turbopack from Next 16.2. Before, a map in a Next.js app drew its background and nothing from its sources. On an older Next with Turbopack, call `setWorkerUrl` from `maplibre-gl` yourself.

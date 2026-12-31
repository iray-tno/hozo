---
'@hozo/maps': patch
---

Android: a `Map` with nothing left to fetch, such as one with an inline style, no longer sometimes stays blank until it is moved. MapLibre keeps its view under a flat colour, markers included, until the third frame after the style has loaded, and a still map can stop at two. `Map` now makes it draw the rest.

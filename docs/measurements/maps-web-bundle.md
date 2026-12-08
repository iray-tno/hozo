# What a map costs a Web screen (RFC 022 §6, measurement 3)

RFC 022 (#2620) asks what a Web screen pays in bundle size for a
`@hozo/maps` map, with and without one.

## Method

`packages/maps/scripts/measure-bundle.mjs` builds two screens with esbuild
0.28. Each build is minified and split, as an app bundler splits it, and
`NODE_ENV` is `production`:

- **without**: React rendering a paragraph;
- **with**: the same screen with a `Map`, a `GeoJSONSource`, a `Layer` and a
  `Marker`.

The script follows each entry's static imports to find what loads at
startup. What loads when the map mounts is everything else, which is the
chunk behind the dynamic `import('maplibre-gl')`. Sizes are summed over the
files, with gzip at level 9 and brotli at its default. Run it with:

```sh
cd packages/maps && node scripts/measure-bundle.mjs
```

Versions: React 19.2, maplibre-gl 6.21.0.

## Results

| | Minified | gzip | brotli |
| --- | --- | --- | --- |
| Without a map, at startup | 218.2 KiB | 67.5 KiB | 58.1 KiB |
| With a map, at startup | 229.3 KiB | 71.9 KiB | 62.1 KiB |
| **Added at startup** | **11.0 KiB** | **4.4 KiB** | **4.0 KiB** |
| Loaded when the map mounts (maplibre-gl) | 1096.4 KiB | 301.5 KiB | 248.5 KiB |
| `maplibre-gl.css` | 69.9 KiB | 9.9 KiB | 8.1 KiB |

The startup cost is `@hozo/maps`'s own code:

| Module | Minified |
| --- | --- |
| `web/map.web.tsx` | 4.1 KiB |
| `accessible-entries.ts` | 1.7 KiB |
| `web/sources.tsx` | 1.5 KiB |
| `web/layer.tsx` | 1.2 KiB |
| `web/marker.tsx` | 1.0 KiB |
| `request-transforms.ts` | 0.8 KiB |
| `web/features.ts`, `web/context.ts` | 0.4 KiB |

## What this decides

- **maplibre-gl is the cost, and it is deferred.** A screen that imports a
  map but has not shown one loads 4.4 KiB gzip more. maplibre-gl's
  301.5 KiB gzip arrives only when the first `Map` mounts. Nothing further
  needs doing for size at startup.
- **The style spec stays out.** The Web entry exports `findNativeStyleGaps`,
  which reads the style spec's `sdk-support` table. The bundler drops it
  from a screen that does not call it: no `@maplibre/maplibre-gl-style-spec`
  module is in either output.
- **The stylesheet is not deferred.** The README has the app import
  `maplibre-gl/dist/maplibre-gl.css` at the top level, so a bundler puts
  its 9.9 KiB gzip in the startup CSS. That is the app's choice to make: an
  app can import it beside the screen that shows the map instead.
- **Not measured:** the time to parse and run maplibre-gl, a real app's
  bundler (Vite, Metro for Web, webpack) rather than esbuild, and the size
  of `react-native-web`, which this package does not use on Web.

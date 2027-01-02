# Portable Three.js fidelity follow-ups

Current baseline: Three.js r180, 11 approximate capability contracts. The
renderer families remain separate as defined in [RFC 004](rfcs/004-three-renderer-families.md).
Improving a bounded approximation does not make the full contract exact.

## Priority 1: bounded line and wireframe colour stops

Previously coloured lines and wireframes sent two encoded sRGB endpoints to a
host gradient. There are two separate errors: the host interpolates encoded
RGB rather than Three.js's linear working RGB, and varying perspective depth
requires rational rather than screen-linear interpolation. Even an
orthographic red/green line has the first error.

For screen-space position `s` and clipped endpoint homogeneous coordinates
`w0`, `w1`, the source interpolation ratio is
`t = s * w0 / ((1 - s) * w1 + s * w0)`. Evaluate the original linear colour
at `t`, then encode a colour stop. More stops improve the existing one-gradient,
one-line draw without generating additional Canvas nodes or draw primitives.

An analytic prototype is reproducible with:

```sh
pnpm --filter @hozo/three exec node scripts/audit-portable-gradients.mjs
```

The r180 red/green fixture evaluates 4,097 positions per line, including
quantization of CSS colour stops. A 32-stop cap with a 1/255 refinement target
gave these maximum errors in 8-bit RGB channel units:

| Endpoint depth ratio | Existing two stops | Bounded prototype | Stops |
| --- | ---: | ---: | ---: |
| 1 | 73.22 | 0.96 | 23 |
| 2 | 105.93 | 1.11 | 25 |
| 4 | 136.54 | 1.22 | 25 |
| 16 | 185.40 | 1.25 | 26 |
| 100 | 223.87 | 1.13 | 32 |

These are mathematical interpolation measurements, not browser/Skia pixel
comparisons or an error guarantee over arbitrary input. The current prototype
still allocates Three.js colours; its timings are not a
production performance claim. The script also reports a warmed five-trial,
1,000-line preparation-only median; it excludes host gradient construction,
drawing, clipping and GPU work. Existing interval errors are reused rather
than reevaluating all colour samples after each split. A local Windows/Node 25
run measured about 32 ms for preparing 1,000 refined lines versus 0.22 ms for
two-stop lines. Thus the candidate is not a free animation improvement: quality
controls, shorter-line budgets and reuse are necessary.

### Implemented opaque RGB boundary

Opaque RGB `LineBasicMaterial` / `LineDashedMaterial` segments and
`MeshBasicMaterial` wireframe edges now evaluate the ratio above **after**
near/viewport/material clipping. The default `lineColorInterpolation="bounded"`
uses a 4,097-entry sRGB lookup table, cached interval errors and at most
`min(32, max(2, 1 + ceil(projectedLength / 2)))` stops. Projected length is in
logical viewport pixels. A one-channel-unit refinement target can be exhausted
by either cap; it is not a general error guarantee. Uniform RGB skips
refinement. A 256-entry FIFO cache reuses immutable stops for equal endpoint
colours, depth ratio and budget, regardless of translation. It is bounded even
when the scene animates continuously.

Use `lineColorInterpolation="endpoints"` on `ThreeCanvas`, or the same option
in `projectThreeScene`, to select the old, cheaper approximation. Transparency,
RGBA, fog, normal-derived colour, disabled colour management and non-linear-sRGB
working spaces are deliberately not refined in this change. Scene node count,
ordering, clipping and source-object identity are unchanged. Classification
remains approximate: exact 105/116 (90.5%), approximate 11, feasible 116/116.

Reproduce upstream pixel comparisons and host timings with:

```sh
pnpm --filter @hozo/three exec node scripts/check-gpu.mjs --portable-only --output ../../artifacts/three-line-fidelity
```

The report compares actual Canvas 2D pixels with upstream r180 `WebGLRenderer`
pixels: orthographic, perspective depth ratios 1/2/16/100, reversed depths,
wireframe, material clipping, viewport clipping and near clipping. Sampling
uses fully covered shared interior pixels, away from vertices where different
wireframe edges overlap. A local Windows Chromium/SwiftShader run compared
1,696 pixels across ten cases: old maximum RGB channel errors 74–221 became
1–2. This does **not** prove identical raster coverage, transparent output or
Native Skia pixels. The Native gradient API accepts the same stop arrays, but
device/Skia pixel evidence remains a follow-up.

Local Node 25 five-trial medians: preparing 1,000 repeated gradient conditions
took 0.47 ms; 1,000 changing, distinct depth conditions took 14.24 ms, compared
with 34.41 ms for the allocating prototype. At 10,000 those production cases
took 4.02 ms and 145.40 ms. The audit also records full projection, including
clipping, and both endpoint/bounded paths. Its full-scene fixture repeats five
conditions, so it must not be presented as a unique-edge cache-miss benchmark.

The browser report includes host gradient creation, raster work and a pixel
readback (three-trial medians, report only). The same repeating-condition
fixture took 11.0/17.8 ms for endpoint/bounded animated projection plus drawing
at 1,000 edges, and 105.8/163.7 ms at 10,000. This headless software/readback
measurement is not device FPS. An unchanged demand scene performs no redraw;
the cached-scene benchmark deliberately forces drawing. Large moving wireframes
still belong on a GPU renderer, or can choose endpoints mode.

Remaining fidelity follow-ups:

- Extend real-pixel evidence to Native Skia and transformed/skinned wireframes.
- Extend colour refinement to alpha only with premultiplied-output pixel checks,
  not just straight RGB. Normal-derived gradients require normalized
  interpolated normals, not just interpolation of endpoint colours.
- Add full-scene/device timings with unique colours and depths. The preparation
  cache-miss benchmark and repeating-condition raster benchmark measure
  different workloads; neither establishes mobile frame rates.

This first fidelity implementation improves both colour space and perspective
without expanding primitive count.

## Priority 2: opt-in, bounded textured-triangle refinement

The projector already retains homogeneous coordinates and UVs through clipping.
Opting into `textureProjection="bounded"` on `ThreeCanvas` or
`projectThreeScene` (default remains `'affine'`) runs conforming edge-flag
subdivision in clip space (`1->2`, `1->3`, or `1->4` per level) only where an
edge's exact screen-space midpoint displacement
`(|w_a - w_b| / (2 * (w_a + w_b))) * ||P_a - P_b||` exceeds `2 px`:

- **Flat and constant-UV views stay untouched.** When `w_a === w_b` (orthographic
  or front-facing planes) or UVs are constant, the fast path returns before
  allocating any sub-mesh and emits the same single affine triangle.
- **Shared edges stay conforming.** Because the edge error and clip-space
  midpoint depend symmetrically on the edge's own endpoints and per-triangle
  depth is bounded uniformly (`maxDepth = 3`, max 64 sub-triangles per clipped
  triangle), adjacent triangles sharing a geometric edge emit identical vertices
  along that edge (0 T-junctions).
- **Hard work cap and single node per clipped triangle.** Sub-triangles pack into
  one indexed `triangle-mesh` node per clipped source triangle, preserving
  `projection.scene.length`, `projection.objects`, clipping, culling, and
  painter order. Extra triangles across a scene stop at
  `textureSubdivisionBudget` (default `2,048`).
- **Still approximate.** Bounded tessellation reduces interior texel drift, not
  to zero, and has no mipmaps or per-fragment sampling. Capability status
  remains `approximate` (`exact 105/116`, `approximate 11`).

Reproduce Web Canvas 2D vs upstream r180 `WebGLRenderer` pixel comparisons and
host timings with:

```sh
pnpm --filter @hozo/three exec node scripts/check-gpu.mjs --portable-only --output ../../artifacts/three-texture-perspective
pnpm --filter @hozo/three exec node scripts/audit-portable-textures.mjs
```

Local Windows Chrome 159 (Canvas 2D vs upstream r180 `WebGLRenderer` on an 8×8
unlit checkerboard at 256×256, fully covered interior pixels):

| Fixture | Samples | Affine tris | Bounded tris | Affine mismatch % | Bounded mismatch % | Affine mean err | Bounded mean err | Affine landmark px | Bounded landmark px | Min alpha (aff/bnd) | Shared-edge T-junctions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `front-facing-control` | 30,976 | 2 | 2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 255/255 | - |
| `oblique-quad` | 38,352 | 5 | 94 | 35.47 | 2.14 | 79.21 | 4.75 | 46.66 | 1.13 | 227/255 | - |
| `receding-checkerboard` | 28,450 | 5 | 98 | 38.24 | 3.71 | 85.34 | 8.23 | 66.66 | 2.79 | 215/255 | - |
| `shared-edge` | 31,364 | 8 | 146 | 43.08 | 4.87 | 96.15 | 10.83 | 37.42 | 3.43 | 207/240 | 0 |
| `near-plane-clipping` | 30,574 | 5 | 115 | 45.87 | 4.71 | 102.42 | 10.52 | 60.46 | 1.65 | 255/255 | - |

Fixed-size workload timings — Web Canvas 2D (3-trial medians including pixel
readback, Windows Chrome 159), Node 25 projection-only (5-trial medians), and
Native Android 16 Skia emulator (`canvas-android`, `android-three-textures.sh`,
Hermes + `@shopify/react-native-skia` `MakeOffscreen` / `drawVertices` /
`readPixels`, 3-trial medians):

| Quads | Size | Projection | Emitted tris | Node proj ms | Web cached draw ms | Web animated proj+draw ms | Native Skia cached draw ms | Native Skia animated proj+draw ms |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 256×256 | affine | 3 | 0.18 | 1.40 | 1.90 | 1.79 | 1.58 |
| 1 | 256×256 | bounded | 63 | 0.20 | 4.10 | 4.30 | 1.65 | 1.86 |
| 25 | 256×256 | affine | 80 | 1.53 | 6.90 | 7.80 | 3.67 | 5.94 |
| 25 | 256×256 | bounded | 1,136 | 0.88 | 63.80 | 59.30 | 6.53 | 10.49 |
| 100 | 256×256 | affine | 297 | 1.59 | 25.40 | 25.50 | 7.51 | 17.30 |
| 100 | 256×256 | bounded | 2,345 (cap) | 1.70 | 119.90 | 127.40 | 13.85 | 26.53 |
| 1 | 512×512 | affine | 3 | 0.01 | 13.40 | 3.90 | 2.95 | 2.74 |
| 1 | 512×512 | bounded | 75 | 0.02 | 6.30 | 6.50 | 3.05 | 3.40 |
| 25 | 512×512 | affine | 80 | 0.23 | 25.40 | 25.50 | 7.99 | 11.02 |
| 25 | 512×512 | bounded | 1,753 | 0.49 | 93.10 | 88.00 | 12.83 | 17.21 |
| 100 | 512×512 | affine | 297 | 1.01 | 43.20 | 43.40 | 16.08 | 25.20 |
| 100 | 512×512 | bounded | 2,345 (cap) | 1.56 | 126.10 | 131.40 | 21.55 | 32.90 |

Native Android 16 Skia pixel and landmark comparison (`canvas-android`,
`examples/native-demo/scripts/android-three-textures.sh`, 8×8 unlit checkerboard
at 256×256 vs exact analytical ray-plane perspective reference):

| Fixture | Samples | Affine tris | Bounded tris | Affine mismatch % | Bounded mismatch % | Affine mean err | Bounded mean err | Affine landmark px | Bounded landmark px | Min alpha (aff/bnd) | Shared-edge T-junctions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `front-facing-control` | 30,976 | 2 | 2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 255/255 | - |
| `oblique-quad` | 38,352 | 5 | 94 | 35.45 | 2.15 | 79.16 | 4.80 | 46.66 | 1.13 | 255/255 | - |
| `receding-checkerboard` | 28,450 | 5 | 98 | 38.22 | 3.67 | 85.35 | 8.20 | 66.66 | 2.79 | 255/255 | - |
| `shared-edge` | 31,366 | 8 | 146 | 43.04 | 4.88 | 96.13 | 10.90 | 37.42 | 3.43 | 255/255 | 0 |
| `near-plane-clipping` | 30,570 | 5 | 115 | 45.86 | 4.74 | 102.42 | 10.58 | 60.46 | 1.65 | 255/255 | - |

Two platform-specific characteristics came out of comparing Web Canvas 2D and
Native Skia side by side:

- **Cost scales sharply on Web Canvas 2D, modestly on Native Skia.** On Web
  Canvas 2D (one clip+drawImage per sub-triangle), 25 receding quads grow from
  7–25 ms to 59–93 ms on Windows Chrome (28–60 ms on Linux CI Chrome). On Native
  Skia (`drawVertices` submits each clipped triangle's sub-mesh in one call),
  the same 25 quads take 6.53–17.21 ms and 100 quads stay capped at 2,345
  triangles / 21.55–32.90 ms even on an emulator.
- **Hairline clip seams depend on the host rasterizer.** Native Skia
  `drawVertices` maintains `255/255` minimum interior alpha across every fixture
  (no internal seams). On Linux headless Chrome 159 (CI `conformance`), software
  Canvas 2D `context.clip()` anti-aliases internal triangle edges down to alpha
  `162`–`191` (even `191` along the two-triangle `front-facing-control` diagonal),
  raising strict `alpha >= 240` pixel mismatch rates to `13.47%`–`17.93%` on
  subdivided meshes even though mean RGB error drops identically (`79.18`–`102.46`
  to `4.81`–`10.84`) and landmark error drops identically (`37.42`–`66.66 px` to
  `1.13`–`3.43 px`).

Because of those Web Canvas 2D draw and clip-seam tradeoffs, `'affine'` remains
the default and `'bounded'` is opt-in for scenes that want reduced perspective
warp on oblique surfaces.

## Priority 3: reuse refinement for fog and normal shading

Line refinement can evaluate existing fog functions at intermediate source
positions rather than merely interpolating endpoint fog colours. For filled
triangles, reuse a single bounded subdivision pass for normal/fog/colour errors;
independent passes would multiply the draw cost. Normal shading must normalize
interpolated normals before encoding each evaluated sample.

## Not a low-cost follow-up

Intersecting triangles and per-pixel depth cannot be repaired by sorting more
carefully. BSP splitting or a CPU depth buffer brings different memory, order,
transparency and performance contracts. Leave this approximation documented
until those costs have a separate design and benchmark.

Reference: [Three.js colour management](https://threejs.org/manual/pages/color-management.html).

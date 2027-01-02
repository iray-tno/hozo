# @hozo/svg

<!-- generated: package-stability -->
> **Stable.** A breaking change comes only in a minor release, and the changelog says what to do about it. [What the levels mean](https://iray-tno.github.io/hozo/docs/reference/packages/#stability)
<!-- /generated: package-stability -->

Universal SVG primitives with one namespace on Web and React Native.

```tsx
import { Svg } from '@hozo/svg'

export function Mark() {
  return (
    <Svg viewBox="0 0 24 24" accessibilityLabel="Complete">
      <Svg.Circle cx={12} cy={12} r={10} />
      <Svg.Path d="M8 12l3 3 5-5" />
    </Svg>
  )
}
```

The Web compiler lowers the namespace to intrinsic SVG elements. Native lowering imports the
matching components from this package, whose `react-native` condition delegates to
`react-native-svg`. Install `react-native-svg` 15.9.0 or newer only in projects that render SVG
on Native. The minimum includes upstream's implemented shadow and composite filters; earlier
15.x versions had warning-only stubs. See the [upstream release](https://github.com/software-mansion/react-native-svg/releases/tag/v15.9.0).
On React Native 0.89, Android needs [15.16.1](https://github.com/software-mansion/react-native-svg/releases/tag/v15.16.1)
or newer to build.

`Svg.Link` is a semantic SVG anchor on Web and a router-aware pressable group on Native. It uses
the same navigation provider as `@hozo/navigation`.

## Icons

`Icon` draws an icon from data, as an inline `<svg>` on the Web and `react-native-svg` on Native (#145):

```tsx
import { Icon } from '@hozo/svg'
import { Search } from 'lucide'                       // or the set's per-icon module, on Metro

<Icon icon={Search} size={16} />                      // beside a word: decoration, hidden
<Icon icon={Wifi} accessibilityLabel="Connected" />   // the information itself: an image
```

- **No icon set is bundled.** `icon` takes the `IconNode` shape that `lucide` exports for every icon (`[['path', { d }], ['circle', { cx, cy, r }], …]`), so an application brings the set it chose and imports only the icons it uses. A set re-exported from one module would be every icon in every Native bundle, because Metro does not tree-shake. Importing an icon's own module costs that icon alone.
- **Decoration unless named.** With no `accessibilityLabel`, an icon is `aria-hidden` on the Web and hidden from TalkBack and VoiceOver on Native. With one, it is `role="img"` with a `<title>` on the Web, and a single `image` element on Native. An icon that is the only thing on a button leaves the name to the button.
- **Other grids.** `viewBox` is `0 0 24 24` by default. For icons drawn on 16 units, pass `viewBox="0 0 16 16"`; `strokeWidth` is in the same units. Shapes are stroked, not filled, so a filled set such as Octicons needs `Svg` instead.
- **Colour.** It is stroked in `currentColor`, so on the Web it takes the text's colour. On Native it takes the colour that a `text-*` class gives the Hozo button or `View` around it, and is black where there is none. `color` sets another.
- **Not part of `@hozo/core`.** `@hozo/svg` is opt-in, and an application that draws no icons carries none of this.

## Filters

The namespace and compiler expose all 26 W3C SVG filter elements:

- **Core primitives** (backed by browser SVG on Web and `react-native-svg` on Native):
  - `Svg.Filter`: definition and region.
  - `Svg.FeColorMatrix`, `Svg.FeGaussianBlur`: color transforms and blur.
  - `Svg.FeOffset`, `Svg.FeFlood`, `Svg.FeComposite`, `Svg.FeBlend`: position, paint, compositing and blending.
  - `Svg.FeMerge`, `Svg.FeMergeNode`: ordered input merging.
  - `Svg.FeDropShadow`: a compact shadow effect (upstream composes it from the other effects on Native).
- **Extended primitives** (backed by browser SVG on Web and Hozo's optional `@shopify/react-native-skia` filter engine on Native):
  - `Svg.FeMorphology`, `Svg.FeDisplacementMap`, `Svg.FeConvolveMatrix`: morphology, displacement mapping, and arbitrary convolution kernels.
  - `Svg.FeComponentTransfer`, `Svg.FeFuncR`, `Svg.FeFuncG`, `Svg.FeFuncB`, `Svg.FeFuncA`: per-channel RGBA transfer functions (`identity`, `table`, `discrete`, `linear`, `gamma`) via SkSL `RuntimeEffect`.
  - `Svg.FeTurbulence`, `Svg.FeTile`, `Svg.FeImage`: procedural Perlin noise, tiling, and external image inputs.
  - `Svg.FeDiffuseLighting`, `Svg.FeSpecularLighting`, `Svg.FeDistantLight`, `Svg.FePointLight`, `Svg.FeSpotLight`: diffuse and specular surface lighting with distant, point, and spot light sources.

Define effects inside `Svg.Defs` and reference the filter by its ID:

```tsx
<Svg viewBox="0 0 80 80">
  <Svg.Defs>
    <Svg.Filter id="soft-gray" x="-20%" y="-20%" width="140%" height="140%">
      <Svg.FeColorMatrix in="SourceGraphic" type="saturate" values="0" result="gray" />
      <Svg.FeGaussianBlur in="gray" stdDeviation="2" />
    </Svg.Filter>
  </Svg.Defs>
  <Svg.Circle cx={40} cy={40} r={20} fill="#2563eb" filter="url(#soft-gray)" />
</Svg>
```

For a shadow, replace the filter's children with:

```tsx
<Svg.FeDropShadow
  in="SourceGraphic"
  dx={2}
  dy={3}
  stdDeviation="2"
  floodColor="#000000"
  floodOpacity={0.4}
/>
```

Use explicit shadow parameters for predictable output. To build your own graph, assign
`result` names and reference them through `in` and `in2`. Put `Svg.FeMergeNode` children inside
`Svg.FeMerge`; their order determines the merge order, and their `in` values select the inputs.

Web uses the browser's SVG filter implementation for all 26 elements. On Native:

- SVGs that use only the 10 core filter elements (or no filters) delegate directly to
  `react-native-svg` (validated against 15.15.5) with zero Skia overhead. Gaussian blur's
  `edgeMode` is not implemented there; use the default `none`. Upstream `FeBlend` supports
  `normal`, `multiply`, `screen`, `darken` and `lighten`, not the full browser blend-mode
  vocabulary.
- SVGs that include any of the 16 extended filter elements (which `react-native-svg` 15.15.5
  exposes only as warning stubs) automatically engage Hozo's Skia filter engine when optional
  peer `@shopify/react-native-skia` (`>=1.0.0`) is installed. Hozo parses the `<Svg.Filter>`
  DAG, compiles every primitive to native Skia `ImageFilter` / SkSL `RuntimeEffect` calls, and
  renders the filtered layers via `SkPicture`. If `@shopify/react-native-skia` is not installed,
  Hozo logs one actionable warning and renders the SVG through `react-native-svg` without
  crashing or invoking upstream's stub warnings.

Specify bounds large enough for the filter to avoid clipping at the filter region. Filters can
allocate offscreen surfaces; apply them to the smallest useful region rather than the entire scene.

Hozo compensates Android Gaussian blur and compact shadow blur for screen density,
root `viewBox` scaling and the difference between SVG standard deviation and Android's
RenderScript radius. Fixed numeric viewports need no extra layout observation; responsive
viewports use their measured native root bounds. The same correction serves named compiler
imports and the author namespace, preserving graph inputs/results and upstream instance refs.
iOS continues to use upstream without this Android-specific conversion. The kernel mapping
comes from [AOSP's implementation](https://android.googlesource.com/platform/frameworks/rs/+/refs/tags/android-13.0.0_r52/cpu_ref/rsCpuIntrinsicBlur.cpp), not a multiplier fitted to one screenshot.

This is not a second renderer or exact raster parity: Android still uses one isotropic
kernel (the larger X/Y deviation), a maximum radius of 25 bitmap pixels (about 10.6px sigma),
and cannot represent arbitrarily tiny positive sigma exactly. Root density/`viewBox` correction
does not infer the bounding box for `primitiveUnits="objectBoundingBox"`, the target element's
additional group transforms, or geometry changed imperatively without a React update. Those
cases and a multipass large-blur implementation remain separate work, rather than silently
claiming full filter-property equivalence.

The conformance report derives the filter-family denominator from upstream's public exports
(26 elements). Its Web and Native sections verify API, compiler, import routing, and Skia filter
graph compilation, **not pixel equivalence or device rendering**. Upstream Native warning-only
stubs remain audited separately alongside Hozo's Skia-backed implementations.

Run `pnpm --filter @hozo/tailwind-conformance report` from the repository root to reproduce it.

<!-- generated: package-footer -->

---

Part of [Hozo](https://iray-tno.github.io/hozo/), a universal UI framework for React Native, compiled by Rust, with native semantics on every platform, first-class accessibility, and diagnostics for humans and AI agents alike. Most applications install [`@hozo/core`](https://www.npmjs.com/package/@hozo/core) and one build integration; see [Getting started](https://iray-tno.github.io/hozo/docs/getting-started/). Source and issues: [github.com/iray-tno/hozo](https://github.com/iray-tno/hozo).

<!-- /generated: package-footer -->

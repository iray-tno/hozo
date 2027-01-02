# @hozo/svg

## 0.14.0

### Minor Changes

- [#3332](https://github.com/iray-tno/hozo/pull/3332) [`ef466a6`](https://github.com/iray-tno/hozo/commit/ef466a6cbbc7036b6951935af4ae92c8444cce86) Thanks [@iray-tno](https://github.com/iray-tno)! - **Breaking:** on React Native, `@hozo/ui` now needs `react-native-svg` 15.9.0 or newer. Install it with `npx expo install react-native-svg`, or your package manager and `npx pod-install`, and rebuild the app. Without it Metro cannot resolve `react-native-svg`. The Web needs nothing new.
  
  `Button` takes an `icon`, with `iconPosition` (`start`, `end` or `top`) and `shape="pill"`: `<Button icon={Save}>Save</Button>`, where `Save` is from `lucide` or any data of that shape, or an element. It sets the icon's size and spacing and hides it from screen readers. `IconButton` is new: a button that is only an icon, in `Button`'s tones and heights, square or round, whose `accessibilityLabel` is required.
  
  On React Native, an `Icon` with no `color` has the text colour of the Hozo button or `View` around it, as on the Web. It was black.
  
  A `neutral` `Button` is as tall as the others, 44px or 36px. Its border made it 2px taller.

### Patch Changes

- Updated dependencies []:
  - @hozo/engine@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [[`3d4c3ea`](https://github.com/iray-tno/hozo/commit/3d4c3ea3218abc9768c9f2c40afe2465e1a72131)]:
  - @hozo/engine@0.13.0

## 0.12.0

### Patch Changes

- Updated dependencies [[`857c94a`](https://github.com/iray-tno/hozo/commit/857c94a8d849b03374b3448e1057bd7424f297a7), [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0), [`8ed5ed9`](https://github.com/iray-tno/hozo/commit/8ed5ed994ffe8f6ebde58d7c46c3d7ba7859301f)]:
  - @hozo/engine@0.12.0

## 0.11.0

### Patch Changes

- Updated dependencies [[`118049e`](https://github.com/iray-tno/hozo/commit/118049e37b796e55a7b1b7df57458fede5e06abd), [`1f34b62`](https://github.com/iray-tno/hozo/commit/1f34b62a8ea662f4ad4fec00335ddea77eed4a26), [`bab6c3d`](https://github.com/iray-tno/hozo/commit/bab6c3d3afb5aa0ed6df3cf44a51784dcc72d76b)]:
  - @hozo/engine@0.11.0

## 0.10.1

### Patch Changes

- Updated dependencies []:
  - @hozo/engine@0.10.1

## 0.10.0

### Patch Changes

- Updated dependencies [[`a4c7681`](https://github.com/iray-tno/hozo/commit/a4c7681221192076a549f60048bb7617a948d637), [`4d2f174`](https://github.com/iray-tno/hozo/commit/4d2f174d0f63a9f870c0703ceb93830e3424aecf)]:
  - @hozo/engine@0.10.0

## 0.9.0

### Minor Changes

- [#2789](https://github.com/iray-tno/hozo/pull/2789) [`76ee81e`](https://github.com/iray-tno/hozo/commit/76ee81e8acbc3ba62d97fdc5c43cdec54280fdba) Thanks [@iray-tno](https://github.com/iray-tno)! - `Icon` takes a `viewBox`, `"0 0 24 24"` by default, on the Web and React Native, for icons drawn on another grid: `<Icon icon={check} viewBox="0 0 16 16" size={16} />`. `strokeWidth` is in its units.

### Patch Changes

- Updated dependencies [[`b1c2644`](https://github.com/iray-tno/hozo/commit/b1c2644b6af5fe7f203fb946f210e2841a2fcdbb), [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6), [`7a87d78`](https://github.com/iray-tno/hozo/commit/7a87d78f5ef2b25f343214d42a25a853954f4533)]:
  - @hozo/engine@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [[`c9515d8`](https://github.com/iray-tno/hozo/commit/c9515d84ffa9093e2f1130302ecad97d93eed64d)]:
  - @hozo/engine@0.8.0

## 0.7.0

### Patch Changes

- [#2525](https://github.com/iray-tno/hozo/pull/2525) [`e1f1548`](https://github.com/iray-tno/hozo/commit/e1f154838795d0a349df79d09232b5d6658d56b0) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a file that draws with `@hozo/svg` no longer bundles Skia. The `Svg` root used to import the Skia filter renderer, so any `Svg`, `Icon` or chart put `@shopify/react-native-skia`, its reconciler, Reanimated and Worklets in the bundle of an app that had Skia installed, whether or not a filter was drawn. The renderer is now registered by the package entry. `@hozo/metro` sends a file's `@hozo/svg` imports to the modules that define them, and keeps them on the entry when the file names one of the 16 filter elements drawn with Skia. A `LineChart` alone went from 1,868,033 to 1,110,130 bytes in a production iOS bundle. A file that reaches a Skia filter element without naming it gets a development warning instead of a silently missing filter.
- Updated dependencies [[`5e5b36b`](https://github.com/iray-tno/hozo/commit/5e5b36ba18801aa96b379f8350f709a9793e6d0f)]:
  - @hozo/engine@0.7.0

## 0.6.0

### Minor Changes

- [#2411](https://github.com/iray-tno/hozo/pull/2411) [`b366e9e`](https://github.com/iray-tno/hozo/commit/b366e9e32ea7b7fd1f7d77db94301825a0280a21) Thanks [@iray-tno](https://github.com/iray-tno)! - Expose and compile all 26 W3C SVG Filter Effects elements (`FeComponentTransfer`, `FeFuncR`/`G`/`B`/`A`, `FeConvolveMatrix`, `FeDiffuseLighting`, `FeSpecularLighting`, `FeDistantLight`, `FePointLight`, `FeSpotLight`, `FeDisplacementMap`, `FeImage`, `FeMorphology`, `FeTile`, and `FeTurbulence` alongside the existing 10 elements) on Web and the `@hozo/svg` ABI.

- [#2411](https://github.com/iray-tno/hozo/pull/2411) [`dc338c1`](https://github.com/iray-tno/hozo/commit/dc338c12f9547f965b81f4a19b12b922a1e92823) Thanks [@iray-tno](https://github.com/iray-tno)! - Implement `FeConvolveMatrix` (via Skia `MakeMatrixConvolution` with W3C kernel reversal, default divisor/target, `edgeMode`, and `preserveAlpha`) and `FeComponentTransfer` with `FeFuncR`/`G`/`B`/`A` (all five W3C transfer functions compiled to a cached SkSL `RuntimeEffect`) in Hozo's Native Skia SVG filter engine.

- [#2411](https://github.com/iray-tno/hozo/pull/2411) [`bc3a23a`](https://github.com/iray-tno/hozo/commit/bc3a23a0644c110f67ac5168c926a94c75bbcc1c) Thanks [@iray-tno](https://github.com/iray-tno)! - Add the SVG filter scene extractor (`extractSvgFilterScene`, `hasHozoSkiaFilter`) and core Skia `SkImageFilter` graph compiler (`buildSkiaFilterGraph`), including `FeMorphology` (`MakeErode`/`MakeDilate`), `FeDisplacementMap` (`MakeDisplacementMap`), `SourceAlpha`, and all 10 standard filter primitives, with `@shopify/react-native-skia` declared as an optional peer dependency.

- [#2411](https://github.com/iray-tno/hozo/pull/2411) [`f4fc769`](https://github.com/iray-tno/hozo/commit/f4fc7697d0a6864cd5b561dc4708da23819eb29d) Thanks [@iray-tno](https://github.com/iray-tno)! - Implement `FeDiffuseLighting`, `FeSpecularLighting`, `FeDistantLight`, `FePointLight`, and `FeSpotLight` in the Skia filter engine, add `renderSvgFilterSceneToPicture`, and wire lazy optional `@shopify/react-native-skia` rendering into Native `<Svg>` whenever a tree contains extended Hozo filter primitives.

- [#2411](https://github.com/iray-tno/hozo/pull/2411) [`b8bf5a4`](https://github.com/iray-tno/hozo/commit/b8bf5a4b07dd934e6b710deaa6445c32f1b4493a) Thanks [@iray-tno](https://github.com/iray-tno)! - Implement `FeTurbulence` (via Skia `MakeFractalNoise`/`MakeTurbulence` with `stitchTiles`), `FeTile` (`MakeTile` across input/target subregions), and `FeImage` (`MakeImage` with `preserveAspectRatio` geometry) in Hozo's Native Skia SVG filter engine.

### Patch Changes

- Updated dependencies [[`44a8f8c`](https://github.com/iray-tno/hozo/commit/44a8f8c100cf5bcc5eb2ebd46573891eca4264e9)]:
  - @hozo/engine@0.6.0

## 0.5.1

### Patch Changes

- Updated dependencies []:
  - @hozo/engine@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [[`cb4b456`](https://github.com/iray-tno/hozo/commit/cb4b4564ddb95d7ecb6f729433bf5c956788b53e), [`ba5beaf`](https://github.com/iray-tno/hozo/commit/ba5beaf2fbaff50a5b6bb1595ee156cae9dd5a1c), [`0001fc4`](https://github.com/iray-tno/hozo/commit/0001fc442e38955770974fb5377002e4deb4b95f), [`ed04074`](https://github.com/iray-tno/hozo/commit/ed04074de82890b87590afb537a0bea99b2751a7), [`6cf46e3`](https://github.com/iray-tno/hozo/commit/6cf46e30640459d327305ffce8b38d26e27b3a9b), [`052b447`](https://github.com/iray-tno/hozo/commit/052b447351a669a12c5b8ced61bef5d07dc8a604), [`43680e3`](https://github.com/iray-tno/hozo/commit/43680e3643ba9f3f6e01f5c7aa885feb8e5c7b04), [`35cc5c3`](https://github.com/iray-tno/hozo/commit/35cc5c31ce90497de9a6f345e884af2d20a6bc60), [`5c823ee`](https://github.com/iray-tno/hozo/commit/5c823ee87f1996f7011290af68702ef7f19e5388), [`70643e9`](https://github.com/iray-tno/hozo/commit/70643e959d229a75fcdbd1316f9a972efb4a2622), [`3a3a8d5`](https://github.com/iray-tno/hozo/commit/3a3a8d52d64d0d580d9afaa298977c5c33f295f2), [`45eda5b`](https://github.com/iray-tno/hozo/commit/45eda5b451bdf1449c7c16172c03b2a9e743aaa6), [`cca1211`](https://github.com/iray-tno/hozo/commit/cca1211b176ec411112275399fc582a92a50efbe), [`4f62450`](https://github.com/iray-tno/hozo/commit/4f624503a4fb9f4af6f699f7d2deb55b69a72c36), [`ddd7c73`](https://github.com/iray-tno/hozo/commit/ddd7c73d09768ad8fbcf55c40859729b7271ea1a), [`2d28017`](https://github.com/iray-tno/hozo/commit/2d2801735d14c61193610e74bc6178f15b79d07e), [`cabc969`](https://github.com/iray-tno/hozo/commit/cabc9695ae805afa2c690aebcad5657f76f95eac), [`3f1754a`](https://github.com/iray-tno/hozo/commit/3f1754a523e62dc44ccc3da7294e9510e5203302), [`b3cf38b`](https://github.com/iray-tno/hozo/commit/b3cf38b30f2fe748c4f73110d01de2566826355a)]:
  - @hozo/engine@0.5.0

## 0.4.0

### Minor Changes

- [#1597](https://github.com/iray-tno/hozo/pull/1597) [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d) Thanks [@iray-tno](https://github.com/iray-tno)! - React Native 0.87 is now the lowest supported version (`react-native: >=0.87`), and `@hozo/media`'s Expo peers move to SDK 58 (`expo-video`, `expo-audio` and `expo-asset` `>=58 <59`). Native gradients go under `backgroundImage` again: the `experimental_backgroundImage` spelling existed only for React Native 0.86, which read nothing else.

### Patch Changes

- Updated dependencies [[`fac2f53`](https://github.com/iray-tno/hozo/commit/fac2f53a7636c7373cf22c4d49fcf5a137bb08ec), [`add3e7b`](https://github.com/iray-tno/hozo/commit/add3e7b2c5a152c770eabee7d09d723e925958e1), [`b59995e`](https://github.com/iray-tno/hozo/commit/b59995e108e4cc9b6d093c2487cebece0d02a707), [`c1ca21a`](https://github.com/iray-tno/hozo/commit/c1ca21afee0e3f4dd92110570f3ff3775b01c4cf), [`b3df5b7`](https://github.com/iray-tno/hozo/commit/b3df5b73a8ec104fe407d89472e4339411de311d), [`c9a3b4d`](https://github.com/iray-tno/hozo/commit/c9a3b4d61541024c66165c91a4b7e2a75c9a203c), [`416d627`](https://github.com/iray-tno/hozo/commit/416d627e8afc6a3f321c95dbe1f74b630d173d7b)]:
  - @hozo/engine@0.4.0

## 0.3.0

### Minor Changes

- [#819](https://github.com/iray-tno/hozo/pull/819) [`a2e519b`](https://github.com/iray-tno/hozo/commit/a2e519b4a11b17154ea7dc62ac6d371f8d4f170a) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `Icon`, which draws an icon from the `IconNode` data `lucide` exports: an inline `<svg>` on the Web and `react-native-svg` on Native. No icon set is bundled; the application imports the icons it uses. An icon is decoration (hidden from assistive technology) unless it has an `accessibilityLabel`, in which case it is one image with that name.

### Patch Changes

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Uncompiled View, Text and Image forward refs to their platform hosts. Container measurement preserves the host instead of replacing it, and Web View layout defaults agree between compiled output and fallback components.
  
  An uncompiled Svg now uses its accessibility label as its name, as the compiled path already did. Web controls, including generated Canvas controls and form/pattern actions, show the shared clickable cursor without giving disabled controls an active pointer.
- Updated dependencies [[`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6)]:
  - @hozo/engine@0.3.0

## 0.2.0

- Expose Filter, FeColorMatrix, FeGaussianBlur, FeBlend, FeComposite, FeDropShadow, FeFlood, FeMerge, FeMergeNode and FeOffset through author and compiler APIs.
- Adapt Android blur/shadow units for density, root viewBox scaling and kernel mapping, backed by shared browser and Native pixel probes.
- Raise the optional `react-native-svg` peer floor to >=15.9.0. Upstream filter limits and Android isotropic/capped-kernel limits remain documented in the README.

See the [Hozo release notes and migration steps](https://github.com/iray-tno/hozo/blob/main/CHANGELOG.md#020) for cross-package changes and measured boundaries.

### Patch Changes

- Updated Hozo dependencies:
  - @hozo/engine@0.2.0

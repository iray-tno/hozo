# @hozo/canvas

## 0.14.0

### Patch Changes

- Updated dependencies []:
  - @hozo/engine@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [[`3d4c3ea`](https://github.com/iray-tno/hozo/commit/3d4c3ea3218abc9768c9f2c40afe2465e1a72131)]:
  - @hozo/engine@0.13.0

## 0.12.0

### Patch Changes

- [#3110](https://github.com/iray-tno/hozo/pull/3110) [`1cada4d`](https://github.com/iray-tno/hozo/commit/1cada4df40bbf6a93ff43828bd2111ae1796f304) Thanks [@iray-tno](https://github.com/iray-tno)! - Pause `ThreeCanvas` `frameloop="always"` automatically on the Web while the canvas is scrolled out of the viewport or the document is hidden. Resuming delivers `delta = 0` on the first frame and excludes paused time from `elapsed`, leaving `frameloop="demand"` and `invalidate()` unchanged. Added an optional Web-only `onVisibilityChange` callback to `@hozo/canvas` so the portable `ThreeCanvas` shares the same behaviour.
- Updated dependencies [[`857c94a`](https://github.com/iray-tno/hozo/commit/857c94a8d849b03374b3448e1057bd7424f297a7), [`919145e`](https://github.com/iray-tno/hozo/commit/919145eb0bd26ccc65169c0ef4bd873381a910e0), [`8ed5ed9`](https://github.com/iray-tno/hozo/commit/8ed5ed994ffe8f6ebde58d7c46c3d7ba7859301f)]:
  - @hozo/engine@0.12.0

## 0.11.0

### Minor Changes

- [#3027](https://github.com/iray-tno/hozo/pull/3027) [`5e283e0`](https://github.com/iray-tno/hozo/commit/5e283e0c6dde76e425c66896ab441ac3a52290e8) Thanks [@iray-tno](https://github.com/iray-tno)! - On the Web, a Canvas now draws a ring around the shape the keyboard has reached. The shape's button is visually hidden, so its own ring was never on screen and a person pressing Tab could not see where they were.
  
  An app that already marks the active shape from `onActiveChange` can turn the ring off with `focusRing={false}`.

### Patch Changes

- [#3020](https://github.com/iray-tno/hozo/pull/3020) [`2dc32c6`](https://github.com/iray-tno/hozo/commit/2dc32c6f6c18fc78ba77a9630dfe63155c5b0219) Thanks [@iray-tno](https://github.com/iray-tno)! - A Canvas shape now always calls `onActiveChange` with `undefined` when it stops being active. A handler written inline that set state was not told, because rendering again forgot which shape was active, so a tooltip or a highlight stayed on screen.

- [#3035](https://github.com/iray-tno/hozo/pull/3035) [`7222517`](https://github.com/iray-tno/hozo/commit/7222517383adcce7b22d58e1dd521ba8b9b05092) Thanks [@iray-tno](https://github.com/iray-tno)! - On React Native, a `Canvas` no longer stays blank, or keeps showing an old
  drawing, when its scene changes while Skia is drawing.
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

### Patch Changes

- Updated dependencies [[`b1c2644`](https://github.com/iray-tno/hozo/commit/b1c2644b6af5fe7f203fb946f210e2841a2fcdbb), [`e260143`](https://github.com/iray-tno/hozo/commit/e26014372251a07a24190314bd74de028d994fe6), [`7a87d78`](https://github.com/iray-tno/hozo/commit/7a87d78f5ef2b25f343214d42a25a853954f4533)]:
  - @hozo/engine@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies [[`c9515d8`](https://github.com/iray-tno/hozo/commit/c9515d84ffa9093e2f1130302ecad97d93eed64d)]:
  - @hozo/engine@0.8.0

## 0.7.0

### Patch Changes

- Updated dependencies [[`5e5b36b`](https://github.com/iray-tno/hozo/commit/5e5b36ba18801aa96b379f8350f709a9793e6d0f)]:
  - @hozo/engine@0.7.0

## 0.6.0

### Minor Changes

- [#2401](https://github.com/iray-tno/hozo/pull/2401) [`44387c9`](https://github.com/iray-tno/hozo/commit/44387c99312117b1d10366af07c0b538ed5101f4) Thanks [@iray-tno](https://github.com/iray-tno)! - Add portable `blendMode` (`CanvasBlendMode`) and `strokeDash` props to `@hozo/canvas` on both Web Canvas 2D and Native Skia, and lower `mix-blend-*` and uniform `border-solid`/`border-dashed`/`border-dotted`/`border-none` utilities in `@hozo/compiler`.

- [#2401](https://github.com/iray-tno/hozo/pull/2401) [`9e38f6d`](https://github.com/iray-tno/hozo/commit/9e38f6d2cba404085e3dee603c2e31503058dae8) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `skewX` and `skewY` to `CanvasTransform` across Web Canvas 2D, Native Skia, and hit testing, and lower `skew-*`, `skew-x-*`, and `skew-y-*` utilities on `Canvas.Group` in `@hozo/compiler`.

- [#2372](https://github.com/iray-tno/hozo/pull/2372) [`ce6f865`](https://github.com/iray-tno/hozo/commit/ce6f8657f923303f2cc584208b60f41245ee8300) Thanks [@iray-tno](https://github.com/iray-tno)! - Lower uniform `rounded-*` utilities to `radius` on `Canvas.RoundedRect` and lower `opacity-*` plus 2D `translate-*`, `scale-*`, and `rotate-*` utilities to `opacity` and `transform` props on `Canvas.Group` (with optional `className` typing on `GroupProps`).

- [#2401](https://github.com/iray-tno/hozo/pull/2401) [`d9a681c`](https://github.com/iray-tno/hozo/commit/d9a681cce9d1127b587acae34790d5829ff49b13) Thanks [@iray-tno](https://github.com/iray-tno)! - Add portable `shadow` (`CanvasShadow`), `shadowColor`, and `blur` props to `@hozo/canvas` on both Web Canvas 2D and Native Skia, and lower `blur-*`, `drop-shadow-*`, `text-shadow-*`, and zero-spread `shadow-2xs`/`shadow-xs`/`shadow-none`/`shadow-<color>` utilities in `@hozo/compiler`.

- [#2401](https://github.com/iray-tno/hozo/pull/2401) [`8f8a2c1`](https://github.com/iray-tno/hozo/commit/8f8a2c159bd532e248572b4a8313bbd6a6b86189) Thanks [@iray-tno](https://github.com/iray-tno)! - Add `textTransform`, `textDecorationLine`, `textDecorationColor`, `textDecorationThickness`, and `textDecorationStyle` to `Canvas.Text` across Web Canvas 2D, Native Skia, text measurement/wrapping, and hit testing, and lower `uppercase`/`lowercase`/`capitalize`/`normal-case`, `underline`/`overline`/`line-through`/`no-underline`, and `decoration-*` utilities in `@hozo/compiler`.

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

### Patch Changes

- [#923](https://github.com/iray-tno/hozo/pull/923) [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6) Thanks [@iray-tno](https://github.com/iray-tno)! - Uncompiled View, Text and Image forward refs to their platform hosts. Container measurement preserves the host instead of replacing it, and Web View layout defaults agree between compiled output and fallback components.
  
  An uncompiled Svg now uses its accessibility label as its name, as the compiled path already did. Web controls, including generated Canvas controls and form/pattern actions, show the shared clickable cursor without giving disabled controls an active pointer.
- Updated dependencies [[`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6), [`8d58223`](https://github.com/iray-tno/hozo/commit/8d5822322607b6214fa7f57d233a9173a45815b6)]:
  - @hozo/engine@0.3.0

## 0.2.0

- Add portable triangle meshes with interpolated vertex colours/alpha and affine colour textures. Preserve per-axis clamp, repeat and mirrored wrapping, and multiply texture tints in linear RGB.
- Expand Android touch/TalkBack acceptance and portable Three scene evidence through the same Canvas boundary. Interpolation/sampling remains the documented portable approximation, not GPU pixel parity.

See the [Hozo release notes and migration steps](https://github.com/iray-tno/hozo/blob/main/CHANGELOG.md#020) for cross-package changes and measured boundaries.

### Patch Changes

- Updated Hozo dependencies:
  - @hozo/engine@0.2.0

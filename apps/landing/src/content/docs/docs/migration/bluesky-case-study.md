---
title: "Case study: Bluesky social-app"
description: "What happens when Hozo audits and compiles Bluesky's 1,660-file React Native application, and what remains when react-native-web is blocked."
sidebar:
  order: 2
---

To test Hozo against a real production React Native codebase rather than synthetic benchmarks, the repository pins a checkout of **Bluesky's [`bluesky-social/social-app`](https://github.com/bluesky-social/social-app)** (`007c893de107c2ecbf2188d618196075f19c8f5a`) and runs two reproducible measurements against it:

1. **`pnpm measure:bluesky`** — a read-only static compiler audit over all 1,660 authored JS/TS files, run as [`hozo dry-fit`](../migration-audit/).
2. **`pnpm measure:bluesky:rnw-free`** — a production Expo Webpack build experiment that compiles app-owned `.ts`/`.tsx` through Hozo and blocks `react-native` and `react-native-web` module resolution to map the exact dependency boundary.

Both reports are committed in [`docs/measurements/`](https://github.com/iray-tno/hozo/tree/main/docs/measurements) (`bluesky-social-app.md` and `bluesky-rnw-free-build.md`) so any change to compiler coverage or diagnostics shows up as a diff.

---

## Part 1: Static compiler audit (`pnpm measure:bluesky`)

### Corpus scope

| Metric | Value |
| --- | --- |
| Repository & commit | `bluesky-social/social-app` @ `007c893de107c2ecbf2188d618196075f19c8f5a` |
| Authored files | **1,660** (`1,049` `.tsx` + `611` `.ts`, **7,216,111 bytes**) |
| Platform split | `1,550` shared · `89` `.web` · `21` `.native` / `.ios` / `.android` |
| Styling surface | `651` files use `style`, `9` use `className`, `695` reference Bluesky's `atoms.*` |

### Headline results

1. **Zero parse or compile failures across all 1,660 files:** extension-aware syntax selection parses `.tsx` as TSX and `.ts` as TypeScript (so generic arrow functions such as `async <T>(...) =>` in `.ts` files parse cleanly without false TSX probe rejections).
2. **1,193 Web components and 1,149 Native components lowered across 573 files:** with **0** `UNLOWERED_REACT_NATIVE_JSX` errors and **0** DOM style-array invariant violations (`[styleA, styleB]` passed raw to a DOM element).
3. **The direct React Native JSX boundary on Web is closed:** Web lowering retains **0** JSX tag occurrences bound to `react-native` across all 1,639 Web-eligible files. Every `<View>`, `<Text>`, `<Pressable>`, `<ScrollView>`, `<FlatList>`, `<Image>`, `<TextInput>`, `<Modal>`, `<ActivityIndicator>`, and `<TouchableOpacity>` in application JSX is lowered to semantic DOM or Hozo's Web components.
4. **218 warnings, 0 errors:**
   - `135` `RN_COMPAT_NOT_INSTALLED` (files where the Web compiler rewrote `Platform`, `StyleSheet`, `Keyboard`, or `Dimensions` imports to `@hozo/rn-compat`, which the unmodified Bluesky checkout does not have installed).
   - `82` accessibility findings in Bluesky's own source: `40` `ARIA_NAME_PROHIBITED`, `30` `A11Y_INTERACTIVE_WITHOUT_ROLE`, `4` `A11Y_INTERACTIVE_NESTING`, `3` `A11Y_PRESS_WITHOUT_KEYBOARD`, `2` `A11Y_MISSING_ACCESSIBLE_NAME`, `2` `ARIA_INCOMPLETE_PATTERN` and `1` `ROLE_HAS_NO_WEB_EQUIVALENT`.
   - `1` `UNSAFE_PROP_SPREAD_AFTER_STYLE`.

   None is about a class: the 9 files that use `className` produce no class warning. The counts are the committed report's [diagnostics table](https://github.com/iray-tno/hozo/blob/main/docs/measurements/bluesky-social-app.md#diagnostics).

### What happens to `react-native` imports and references on Web

The audit records what the Web lowering actually did with each `react-native`
binding in the 1,639 files it compiles for the Web. Type references (720) are
counted apart and are not migration work.

- **Imports:** `213` moved to a Hozo package, `406` are type-only, `668`
  import declarations stay on `react-native`, and `2` forwarding edges are not
  assessed. A declaration that stays is not necessarily still used: lowering
  can remove every use of a tag and leave the import for the bundler to drop.
- **JSX tags:** `5,094` opening and closing tag occurrences. `5,056` are
  replaced by Hozo's output; `38` keep their spelling because their import
  moved to a Hozo package.
- **Other runtime references:** of `323`, `187` go through an import that moved
  to Hozo, `121` still reach `react-native`, and `15` sit inside generated
  code and are not assessed. The ones that stay are platform services, led by
  `Alert.alert` (28), `LayoutAnimation.configureNext` (23),
  `LayoutAnimation.Presets.easeInEaseOut` (22), `AppState.addEventListener`
  (7) and `Linking.openURL` (6). A reference whose import moved still needs its
  own evidence: `StyleSheet.create` (47), `Platform.OS` (32) and
  `Keyboard.dismiss` (24) moved to Hozo, which does not by itself
  show that they behave the same.

Every count is from the committed
[report](https://github.com/iray-tno/hozo/blob/main/docs/measurements/bluesky-social-app.md).

---

## Part 2: Production Webpack RNW-free build experiment (`pnpm measure:bluesky:rnw-free`)

Closing the direct JSX boundary in source files is necessary, but it is not the same as building a production Web bundle without `react-native-web`. To measure the full dependency graph honestly, `scripts/measure-rnw-free-build.mjs` runs Bluesky's production Expo Webpack build three ways:

1. **Unmodified baseline:** standard Expo Webpack production build.
2. **Hozo-lowered build:** app-owned `src/**/*.{ts,tsx}` runs through Hozo's Web lowerer (`unloweredReactNativeJsx: 'error'`) before Babel/Webpack.
3. **Hozo-lowered + RNW blocked:** the same Hozo-lowered build, but Webpack aliases `react-native` and `react-native-web` to an absent module so every remaining import request fails with an exact issuer trace.

### What the three builds showed

| Build | Webpack errors | Bundled `react-native-web` modules | What it proves |
| --- | --- | --- | --- |
| 1. Unmodified baseline | `0` | `74` modules (`430,839` unminified bytes) | The baseline app builds cleanly and ships ~431 KB of `react-native-web`. |
| 2. Hozo-lowered (`src/`) | `0` | `71` modules | Hozo's Web output compiles and bundles cleanly inside Bluesky's production Webpack pipeline. |
| 3. Hozo-lowered + RNW blocked | `274` errors (`270` requests from `177` modules) | `0` modules | Removing `react-native-web` entirely is blocked by **35 app modules** (non-JSX platform APIs) and **138 modules across 40 third-party packages**. |

### Why 35 app modules and 40 third-party packages still requested `react-native`

1. **Zero P0 Hozo core gaps in app code:** after Hozo lowering and moving `Pressable`, `TextInput`, `FlatList`, `ScrollView`, and `@hozo/rn-compat` APIs, the P0 core-gap table (`View`, `Pressable`, `FlatList`, `ScrollView`, `TextInput`) and P1 foundation table (`Dimensions`, `useWindowDimensions`, `useColorScheme`, `AccessibilityInfo`) in reachable app modules are **both 0**.
2. **The 35 app modules are platform services and imperative escape hatches:** `Linking`, `AppState`, `Share`, `InteractionManager`, `LayoutAnimation`, `Alert`, `BackHandler` and `findNodeHandle`, plus a narrow use of `Animated` in 2 modules. None is a view or style primitive.
3. **The 138 third-party modules come from 40 external React Native libraries:** led by `@sentry/react-native` (24 modules), `@react-navigation/elements` (19), `react-native-keyboard-controller` (19), `react-native-reanimated` (9), `@react-navigation/bottom-tabs` (8), `expo-image` (5), `react-native-progress` (5), `@react-navigation/native` (4), and `react-native-svg` (4). Because those `node_modules` packages are published targeting `react-native`, fully eliminating `react-native-web` from a bundle that keeps those libraries requires either Web-specific package entry points or bundler-level aliasing to `@hozo/rn-compat`.

## Reproducing both measurements locally

From a Hozo repository checkout:

```sh
# 1. Static migration audit (~10s warm; clones pinned social-app into temp/social-app on first run)
pnpm measure:bluesky

# 2. Production Webpack RNW-free boundary experiment (requires Node 24 for Bluesky's lockfile)
mise exec node@24.19.0 -- pnpm measure:bluesky:rnw-free
```

---
'@hozo/svg': patch
'@hozo/metro': patch
---

On React Native, a file that draws with `@hozo/svg` no longer bundles Skia. The `Svg` root used to import the Skia filter renderer, so any `Svg`, `Icon` or chart put `@shopify/react-native-skia`, its reconciler, Reanimated and Worklets in the bundle of an app that had Skia installed, whether or not a filter was drawn. The renderer is now registered by the package entry. `@hozo/metro` sends a file's `@hozo/svg` imports to the modules that define them, and keeps them on the entry when the file names one of the 16 filter elements drawn with Skia. A `LineChart` alone went from 1,868,033 to 1,110,130 bytes in a production iOS bundle. A file that reaches a Skia filter element without naming it gets a development warning instead of a silently missing filter.

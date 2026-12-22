---
'@hozo/a2ui': minor
---

Add `@hozo/a2ui/basic`, A2UI's own Basic Catalog drawn with `@hozo/ui` on the Web and React Native, so an agent written for it works without changes. Register `a2uiBasicCatalogs` beside `hozoUiCatalog`. It draws all 18 components and runs all 14 functions, for v1.0 and v0.9.1. Its icons are drawn with `@hozo/svg`, now an optional peer: install it, and `react-native-svg` on Native, to use this entry.

`Video` and `AudioPlayer` are links until the app passes `media: a2uiBasicMedia`, from `@hozo/a2ui/basic/media`, to `createA2uiBasicCatalogs`. That entry plays them in place with `@hozo/media`, another optional peer, which needs `expo-video` and `expo-audio` on Native.

For presenters of your own: `write` now returns whether the prop was bound to data, and `componentName(id)` says which component an id is.

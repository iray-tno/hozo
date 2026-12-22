---
'@hozo/a2ui': minor
---

Add `@hozo/a2ui/basic`, A2UI's own Basic Catalog drawn with `@hozo/ui` on the Web and React Native, so an agent written for it works without changes. Register `a2uiBasicCatalogs` beside `hozoUiCatalog`. It draws `Text`, `Row`, `Column`, `List`, `Card`, `Tabs`, `Divider`, `Button`, `Modal`, `TextField`, `CheckBox`, `ChoicePicker`, `Slider`, `DateTimeInput`, `Icon` and `Image`, for v1.0 and v0.9.1. Its icons are drawn with `@hozo/svg`, now an optional peer: install it, and `react-native-svg` on Native, to use this entry.

For presenters of your own: `write` now returns whether the prop was bound to data, and `componentName(id)` says which component an id is.

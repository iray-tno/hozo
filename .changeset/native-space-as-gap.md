---
'@hozo/compiler': patch
---

React Native: `space-x-*` and `space-y-*` now reach components that do not pass `style` on. `<View className="space-y-4"><Row /><Row /></View>` left the rows touching when `Row` ignored `style`; the spacing is now the parent's own `gap` where that lays the children out as the margins do. A margin a component sets for itself, out of sight of the parent, now adds to the spacing instead of being replaced by it.

---
'@hozo/compiler': minor
'@hozo/primitives': minor
'@hozo/rn-compat': minor
---

Lay out the children of `Pressable` and `TouchableOpacity` as a column on the Web, as React Native does. `flex-row`, `items-center`, `justify-center` and `gap-*` now work on them without `flex`.

**Breaking on the Web:** a `Pressable` with several children, or with text beside an element, used to put them on one line and now stacks them. `flex` alone no longer makes a row, and the compiler says so (`FLEX_DIRECTION_UNSAID`). Write `flex-row`. A `Pressable` with `href` is now a block of its own instead of flowing inside a line; use `Link` there.

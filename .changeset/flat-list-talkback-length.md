---
"@hozo/primitives": patch
"@hozo/core": patch
---

On Android with React Native 0.89 or later, TalkBack says how many items a `FlatList` has again, not just the ones on screen. React Native 0.87 and 0.88 crash when a list says this, so it stays off there. A `FlatList` with `numColumns` also reports the right row for each of its rows, on every version.

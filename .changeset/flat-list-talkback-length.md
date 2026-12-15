---
"@hozo/primitives": patch
"@hozo/core": patch
---

On Android with React Native 0.89 or later, TalkBack says how long a `FlatList` is and where each row sits: "In list Inbox, 60 items", then "41 of 60". With `numColumns` it says the length only. React Native 0.87 and 0.88 crash when a list says its length, so nothing changes there.

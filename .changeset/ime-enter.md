---
'@hozo/primitives': patch
'@hozo/patterns': patch
---

On the Web, Enter that accepts an IME conversion no longer calls `TextInput`'s `onSubmitEditing`, so a Japanese, Chinese or Korean word is not submitted half converted. `Combobox` and `CommandPalette` leave the IME its arrow keys, Enter and Escape too.

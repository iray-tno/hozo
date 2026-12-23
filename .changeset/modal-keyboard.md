---
'@hozo/patterns': patch
---

On React Native, `BottomSheet`, `Dialog`, `AlertDialog` and `Drawer` stay above the keyboard. A field in a sheet was behind it, and so were the lower part of a tall dialog and its buttons. A `Dialog` whose classes include `overflow-y-auto`, as the one in `@hozo/ui` does, now scrolls on React Native too.

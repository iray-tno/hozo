---
"@hozo/compiler": patch
"@hozo/primitives": patch
"@hozo/core": patch
---

On React Native, a value written between strings is drawn again. `<Pressable>Pressed {count} times</Pressable>` showed "Pressed" and "times" on two lines and lost the number; it is now one line of text with the spaces you wrote. The same holds in a `View`, and an element in that place, as in `Save {icon}`, still renders as itself.

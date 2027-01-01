---
"@hozo/compiler": patch
---

On Native, a named prop written after a spread now wins over the spread's, as it does uncompiled and on the Web. In `<Button {...rest} onPress={submit}>`, the `onPress` inside `rest` ran instead, with no warning; the same held for `disabled`, `testID`, `accessibilityLabel` and the other props the compiler knows.

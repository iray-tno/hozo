---
'@hozo/behaviors': patch
'@hozo/form': patch
'@hozo/primitives': patch
'@hozo/ui': patch
---

Add `PasswordInput`, a password field with a button that shows what was typed, and `SearchInput`, a search field with a clear button. The password is hidden again when its form is submitted. Escape clears a search, and Enter calls `onSearch`, but not the Enter an IME takes. The built-in words are in `hozoMessages`. The uncompiled `Button` now keeps `onMouseDown` on the Web.

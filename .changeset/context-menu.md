---
'@hozo/patterns': patch
'@hozo/ui': patch
---

Add `ContextMenu`, a menu for a region. On the Web, a right-click opens it at the pointer, and Shift+F10 or the Menu key opens it from inside the region. On React Native, a long press opens it, and a screen reader is offered the same thing as a long-press action named after the menu. What opens is the menu `Menu` opens, with the same keys and focus. `@hozo/ui` draws it with Menu's panel and items.

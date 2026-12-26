---
'@hozo/compiler': patch
'@hozo/patterns': patch
---

Treat pattern state class lists (`disabledItemClassName`, `currentItemClassName`, `activeItemClassName`, `completedIndicatorClassName`, and peers) in the state tier on the Web, matching React Native and decision 009 (#3125). A caller's base item class now recolours plain items without overriding a disabled, active, current or completed item's look, while a caller's class passed to the state prop still overrides both.

---
"@hozo/primitives": patch
"@hozo/ui": patch
---

On iOS, the lower edge of text typed into `Input` and the other one-line fields is no longer cut off. iOS draws the text of a line taller than its font at the bottom of the field, so the tails of letters like "g" and "p" were missing.

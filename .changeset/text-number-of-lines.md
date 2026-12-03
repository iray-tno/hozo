---
'@hozo/compiler': patch
'@hozo/primitives': patch
---

`numberOfLines` on a `Text` now cuts the text on the Web, up to 10 lines, and `selectable={false}` stops it being selected. Both used to be copied onto the `<span>`, where they did nothing. `ellipsizeMode` is no longer copied, and a value other than `tail` is reported, since the Web always cuts the end.

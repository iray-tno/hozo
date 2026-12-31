---
"@hozo/ui": patch
---

`CodeDiff` and `ImageAnnotator` keep their live region on the page from the start, so that a screen reader that only reads changes also reads the first message.

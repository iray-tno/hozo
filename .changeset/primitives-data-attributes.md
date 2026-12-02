---
'@hozo/primitives': patch
'@hozo/typography': patch
'@hozo/semantics': patch
---

`View`, `Text`, `Image`, the typography primitives (`Paragraph`, `Heading`, …) and the semantic primitives (`Section`, `List`, `ListItem`, …) now accept `data-*` attributes, as `Button` already did. The compiler already wrote them through to the element; TypeScript now accepts them, and the uncompiled components write them to the DOM as well. On Native they pass through to the host view as before.

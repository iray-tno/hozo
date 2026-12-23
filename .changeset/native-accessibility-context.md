---
'@hozo/compiler': patch
---

Native compilation now accepts labels on elements without an explicit role, such as an accessible `View`. Explicit roles still receive naming checks. Nested controls get a Native focus warning unless the enclosing control explicitly sets `accessible={false}`. Web diagnostics are unchanged.

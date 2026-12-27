---
'@hozo/compiler': patch
---

`shadow-lg shadow-inherit` draws its shadow on the Web, in the colour the parent sets. The shadow used to disappear without a warning, and so did a ring, gradient or mask with an `-inherit` colour. React Native cannot inherit these colours: it now reports the class and keeps the rest of the effect.

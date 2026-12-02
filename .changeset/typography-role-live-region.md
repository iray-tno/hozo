---
'@hozo/typography': patch
---

`Paragraph`, `Heading` and the other typography primitives now accept `role` and `accessibilityLiveRegion`, mapped as `View` maps them, so an inline validation message can be `<Paragraph role="alert">` and stay a paragraph. The compiler already wrote both through on the Web and on Native; TypeScript now accepts them, and the uncompiled Web components write `role` and `aria-live` too.

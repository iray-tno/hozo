---
'@hozo/compiler': patch
---

A `Pressable` whose role is chosen by a condition, such as `accessibilityRole={radio ? 'radio' : 'checkbox'}`, no longer gets `A11Y_INTERACTIVE_WITHOUT_ROLE` when every choice names a role both platforms have. A choice that is missing, empty or not a literal still does.

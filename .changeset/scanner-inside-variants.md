---
'@hozo/compiler': patch
---

A class written with Tailwind's `*:` or `**:` now gets its CSS when it reaches an element through a class string, as `aria-selected:**:text-inherit` does in a component's class list. The scanner used to cut the name at its `*`, so the class had no rule and nothing said so. `hozo show` no longer reports such a class as one Tailwind has no rule for. On React Native, where a string resolved while the app runs cannot style what is inside an element, the class now says so.

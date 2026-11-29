---
"@hozo/compiler": patch
---

On React Native, a variant rule that is reported or can never apply on that element (`hover:` on a
plain `View`, `disabled:` with no `disabled` prop, `first:` on a later sibling,
`md:first-of-type:`) no longer leaves a `StyleSheet` entry that nothing reads.

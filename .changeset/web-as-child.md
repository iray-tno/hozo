---
'@hozo/compiler': patch
---

Keep a `Pressable`, `Button` or `Link` written as the child of an `asChild` component on the Web. `<Link href="/x" asChild><Pressable>` used to compile the `Pressable` to a `<div>`, so the address and the press handler `Link` gives its child did nothing.

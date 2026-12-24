---
'@hozo/compiler': minor
'@hozo/engine': minor
'@hozo/tailwind': minor
---

Add the variants `ios:`, `android:`, `native:` and `web:`, with the names NativeWind uses: `p-4 ios:pt-6 web:max-w-xl`. They stack with other variants, `not-ios:` works, and they win over the same class without a variant whichever is written first. A class for another platform is left out of the build and causes no warning there. Before, these classes did nothing. A project with a `@custom-variant` of its own under one of these names now gets Hozo's meaning on the elements Hozo compiles.

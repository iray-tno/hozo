---
"@hozo/compiler": patch
"@hozo/engine": patch
"@hozo/core": patch
"@hozo/metro": patch
---

On React Native, a class resolved at run time follows dark mode when it names a theme token with a `--dark` value. `<Text className={className}>` with `text-hozo-text-body` kept its light colour, which left A2UI's text close to unreadable on a dark card.

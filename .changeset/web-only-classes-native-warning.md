---
'@hozo/engine': patch
---

A React Native development build no longer reports a `web:` or `not-native:` class as missing from the app's class map when the class arrives in a string resolved while the app runs. Such a class is for the Web alone, so it is left out of that map on purpose.

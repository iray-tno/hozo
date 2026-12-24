---
"@hozo/compiler": patch
---

Support declarative native widget actions on `<Button data-widget-action="...">` with typed scalar `data-widget-*` payloads in standalone SwiftUI and Android Jetpack Glance 1.1 widget codegen. On SwiftUI this emits typed `AppIntent` (or iOS `LiveActivityIntent`) structs with `@Parameter` properties and `Button(intent: ...)`; on Jetpack Glance 1.1 it emits `ActionCallback` classes with `ActionParameters.Key<T>` constants and `.clickable(actionRunCallback<...>(actionParametersOf(...)))`.

---
"@hozo/compiler": patch
"@hozo/cli": patch
---

Add widget size family declarations (`families` / `--families`), configurable iOS 17+ / macOS 14+ `AppIntentConfiguration` scaffolds (`scaffoldKind: 'app-intent'`), and iOS 16.1+ `ActivityKit` / `DynamicIsland` Live Activity scaffolds (`scaffoldKind: 'live-activity'`) to `compileWidget` and `hozo widget`. On Android Jetpack Glance 1.1, home-screen families lower to `SizeMode.Responsive(setOf(DpSize(...)))`, while Apple-only accessory families and iOS-only scaffold kinds emit explicit diagnostics.

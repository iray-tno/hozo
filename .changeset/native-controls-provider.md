---
"@hozo/behaviors": patch
"@hozo/patterns": patch
"@hozo/form": patch
"@hozo/ui": patch
---

Add opt-in `HozoNativeControlsProvider` and `useHozoNativeControls` seam in `@hozo/behaviors` and wire it into the React Native halves of `Switch`, `Slider`, `BottomSheet`, `Menu`, `DatePicker`, and `NativeSelect` so applications can plug in platform-native controls (such as `@expo/ui` SwiftUI / Jetpack Compose adapters) with automatic fallback to Hozo's built-in accessible controls and zero changes to Web or default Native output.

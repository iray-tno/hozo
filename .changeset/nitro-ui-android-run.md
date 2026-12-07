---
'@hozo/nitro-ui': patch
'@hozo/compiler': patch
---

NitroUI: a `ScrollView`'s children go into one `ScrollViewContent`, which Android requires, and an `Image` crops to its own box, as on React Native and the Web. Found by running a screen on an Android emulator.

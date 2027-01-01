---
"@hozo/behaviors": minor
"@hozo/core": minor
"@hozo/ui": minor
"@hozo/a2ui": minor
"@hozo/metro": minor
---

**Breaking:** `useHozoMessage()` and `englishHozoMessage` take the new type `HozoBaseMessageKey`. If your code keeps a key in a variable typed `HozoMessageKey` and passes it to either, type it `HozoBaseMessageKey`. Keys written in place, `hozoMessages` and the `translate` of a provider are as before.

An app no longer loads the English of components it does not draw: `AudioWaveform`, `CodeDiff`, `DataGrid`, `ImageAnnotator`, `ResourceScheduler`, `TraceWaterfall` and `@hozo/a2ui` bring their own words. Metro also splits imports from `@hozo/behaviors/native`, which used to load every behaviour.

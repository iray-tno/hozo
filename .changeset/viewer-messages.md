---
'@hozo/behaviors': minor
'@hozo/core': minor
'@hozo/ui': minor
---

`AudioWaveform`, `CodeDiff`, `DataGrid`, `ImageAnnotator`, `ResourceScheduler` and `TraceWaterfall` take their words from `HozoI18nProvider`, and `hozoMessages` has the keys. `@hozo/core` now exports `useHozoMessage`, which resolves one of Hozo's strings, and `englishHozoMessage`, its English for code outside React.

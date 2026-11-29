---
'@hozo/charts': patch
---

On Native, a chart's hidden table is mounted only while a screen reader is running, and when one is turned on over a chart already drawn. At 1,000 rows the table took 2–3.5 s of a chart's first draw on the Android emulator and the iOS simulator. `showTable` still puts it on screen for everyone, and the summary is always there.

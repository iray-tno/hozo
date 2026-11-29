---
'@hozo/charts': patch
---

A chart re-rendered with props of the same values, as a screen's state change does, keeps its model, its table and its marks instead of rebuilding them. On the iOS simulator that re-render cost 200–930 ms at 1,000 rows and more. An options object written inline for `brush` no longer rebuilds the chart either; `data`, `series` and the axes still need to keep their identity, as React's other memoised components ask.

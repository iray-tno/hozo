---
'@hozo/charts': minor
---

Add `CandlestickChart`: an open, high, low and close per row, drawn hollow when the close is higher and filled when it is lower, so direction does not depend on colour. Put a `BarChart` of the volume under it in a `ChartSync` to show one day in both. A row without all four prices, or whose high and low do not contain the open and close, is not drawn, and the table and summary say so.

---
"@hozo/charts": minor
---

Line, area and composed charts of many values take less time to draw, update
and point at.

- A line with more than eight values to a point of width (about 6,000 rows on
  an 800 point chart) is drawn through the first, last, lowest and highest
  value of every half point. Spikes and gaps stay where they were. The table,
  the tooltip, the keys and the axes still read every row. Such a line changes
  to new data at once rather than sliding, and is straight between values
  whatever `curve` says.
- New data no longer moves the points a line does not draw.
- On a time axis without a `format`, a row's date is written when it is read.
  `ChartModel` has a `names` for reading them that way; `categories` still
  holds them all.

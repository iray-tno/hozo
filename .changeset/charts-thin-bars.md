---
'@hozo/charts': patch
---

Large charts draw faster. A scatter's dots and a heatmap's cells are drawn as one path per fill from 1,000 marks, and bars thinner than a point as one rect per series per point column. At 20,000 values the first draw on the iOS simulator fell from 1.4–1.8 s to 0.17–0.37 s. The table, the tooltip and the keys still read every value.

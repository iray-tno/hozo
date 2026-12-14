---
'@hozo/maps': patch
---

On Native, a `Popup` keeps following the map when projections are answered after the next camera event. It dropped each late answer, so where every answer was late it would have stood still until the map stopped.

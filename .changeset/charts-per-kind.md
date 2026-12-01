---
'@hozo/charts': patch
'@hozo/metro': patch
---

An app that draws one chart no longer bundles every chart kind's layout. Each chart is now made on its own: on Web, as a separate pure call that a bundler can drop, and on Native, in a module of its own that `@hozo/metro` sends the import to. A `LineChart`-only Web build goes from 106,888 to 68,995 bytes minified (31,659 to 20,886 gzip).

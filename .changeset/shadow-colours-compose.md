---
'@hozo/compiler': patch
---

On the Web, a drop shadow stays when another condition or another class writes a filter: `drop-shadow-lg hover:sepia` lost the shadow while hovered. A colour for a drop shadow or a text shadow now reaches the shadow from another condition or another class as well. `drop-shadow-lg hover:drop-shadow-red-500` and `text-shadow-lg hover:text-shadow-red-500` changed nothing, and neither colour did anything when the class list was read at run time.

---
'@hozo/patterns': patch
'@hozo/engine': patch
'@hozo/ui': patch
---

On React Native, an Accordion panel that animates its height no longer flickers open and shut when it is tapped, and no longer opens to an empty box afterwards. Its content was measured while the panel squeezed it, so closing a panel restarted its own animation and then remembered the text as having no height. A transition read from classes also no longer starts over each time its component renders.

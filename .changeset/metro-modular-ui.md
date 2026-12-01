---
'@hozo/metro': patch
---

On React Native, `import { Button } from '@hozo/ui'` now loads the Button module rather than every `@hozo/ui` component. `@hozo/metro` already rewrote imports from the other Hozo barrels to the modules that define each name; `@hozo/ui` was missing from that list. A screen with one Button drops from 1,056,503 to 164,298 units of Hozo code in the development bundle.

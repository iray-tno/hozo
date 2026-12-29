---
"@hozo/cli": patch
---

Add `hozo a11y-report <report>` (RFC 025) to render a static accessibility review report (Markdown or JSON) from a saved `hozo dry-fit --format json` or `hozo square --format json` report, mapping all 17 `A11Y_*`/`ARIA_*` diagnostics and 5 additional accessibility signals to WCAG 2.2 / WCAG2ICT review questions alongside scope gaps and an untested human review checklist.

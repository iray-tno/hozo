---
"@hozo/behaviors": patch
"@hozo/core": patch
---

Escape ICU syntax characters (`'`, `{`, `}`, `#`) in pre-interpolated fallback strings passed to `fromReactIntl`, and export `toI18nextMessages()` so i18next projects can seed catalogues directly from `hozoMessages`.

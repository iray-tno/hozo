---
'@hozo/cli': minor
'@hozo/compiler': minor
'@hozo/navigation': minor
---

**Breaking:** `@hozo/migration-audit` is now part of `@hozo/cli` and is no longer released, and the three binaries deprecated in 0.5.0 are gone.

- Replace `hozo-migration-audit` with `hozo dry-fit`, `hozo-manifest` with `hozo manifest`, and `hozo-links` with `hozo links`. The options, output files and JSON are the same. All three need `@hozo/cli` installed.
- Remove `@hozo/migration-audit` from `package.json`. If you imported `measureRealApp`, `compareReports` or `runCli` from it, run `hozo dry-fit --format json` (with `--compare` for a comparison) and read its report instead.

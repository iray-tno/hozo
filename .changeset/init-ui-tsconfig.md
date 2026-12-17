---
'@hozo/cli': patch
---

`hozo init` sets `allowImportingTsExtensions` in `tsconfig.json` when the project uses `@hozo/ui`, whose source needs it. Without it, `hozo init --ui` reported every check as passing and `next build` then failed to type-check. Where `init` cannot tell that TypeScript will accept the option, it leaves the file alone and prints what to set.

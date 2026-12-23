# Accessibility diagnostics on four React Native apps

Run `pnpm measure:a11y` from a built workspace. The command fetches four shallow
checkouts under `temp/`, builds the compiler once and runs `hozo dry-fit`
sequentially. It does not install or run the apps. A mismatched checkout is
left alone. A dirty or unverifiable checkout cannot supply a measurement.
The existing `pnpm measure:bluesky` command still runs its own single-app audit.

The [runner](../../scripts/measure-corpus.mjs) pins each commit and source root.
The scope includes tests under those roots. Web and Native select files by
platform. Shared files use the default Android probe on Native. A file may
contribute to both targets. No application dependencies or custom primitive
sources are supplied.

## Reading the results

`artifacts/measurements/a11y/summary.json` records the commit, authored source
hash and file counts for each app. For each backend, `selected` is the sum of

- `lowered` — completed targets with at least one semantic component
- `withoutComponents` — completed targets with no semantic component, including
  utilities and components the compiler leaves alone
- `failed` — targets that did not complete, even if partial output exists

`findings` counts individual `A11Y_*` and `ARIA_*` diagnostics. `byCode` groups
those observations and `affectedFiles` counts distinct files on that target.
A module diagnostic can exist without a lowered component. Other checks such
as contrast and motion remain in the raw report.

For triage, open the corresponding `<app>.json` in the same directory. Match
`findings` by file, backend and code. Inspect authored locations where available
and check callers before judging a missing ancestor. A component with no local
tablist can be used inside one in another component. Compare the same source
hashes and inspect the compiler binding recorded under `toolchain` when
comparing runs.

These counts describe static diagnostics. A quiet file does not establish
accessibility, and two warnings on different targets can have one source cause.
The selection includes files with no JSX. Dividing findings by files would
give neither a detection rate nor a false-positive rate.

# Repository documentation

User-facing guides, component demos, and API references live in
[`apps/landing/src/content/docs/`](../apps/landing/src/content/docs/) and are
published at <https://iray-tno.github.io/hozo/docs/>. This directory holds
repository-level specifications, settled decisions, generated snapshots,
measurements, and operational notes.

## Specifications and design decisions

- [`rfcs/`](rfcs/README.md) — living technical specifications and AT
  verification matrices for each area of Hozo.
- [`decisions/`](decisions/README.md) — settled design questions, with the
  evidence, rejected options, and reopening criteria.
- [`proposal.md`](proposal.md) — the original design document (Japanese).

## Generated references

Do not edit these by hand; regenerate them with the matching script and verify
with `pnpm docs:check` / `pnpm docs:api:check`:

- [`primitives.md`](primitives.md) — every `@hozo/core` primitive and what it
  lowers to (`pnpm docs:primitives`).
- [`components.md`](components.md) — `@hozo/ui` component props, slots, and
  semantic theme tokens (`pnpm docs:components`).
- [`api/`](api/) — committed public TypeScript API snapshots for every
  published package (`pnpm docs:api`, see [RFC 027](rfcs/027-package-stability.md)).

## Measurements and validation

- [`measurements/`](measurements/README.md) — benchmarks, real-app corpus
  audits, spikes, and per-slice compiler evidence.
- [`validation/runtime-class-list.md`](validation/runtime-class-list.md) —
  workflow guide for the `runtime-class-list` Native rendering measurement.

## Operations and releases

- [`flaky-tests.md`](flaky-tests.md) — known intermittent tests, linked to
  their tracking issues.
- [`release-verification.md`](release-verification.md) — checklist run before
  and after cutting a release tag.
- [`releases/0.2.0-audit.md`](releases/0.2.0-audit.md) — reproducible commit
  ledger for the `0.2.0` release.
- [`search-engine-notifications.md`](search-engine-notifications.md) — how
  `deploy-pages.yml` notifies search engines on publish.

## Technical notes and investigations

Focused notes that document a narrow contract or historical investigation
without needing a full RFC:

- [`button-host-attributes.md`](button-host-attributes.md) — `nativeID` vs
  `testID` mapping on `Button` hosts.
- [`disabled-navigation.md`](disabled-navigation.md) — behaviour of `disabled`
  on `Link`, destination-bearing `Button`, and `Pressable`.
- [`native-input-state-styles.md`](native-input-state-styles.md) — Native
  `TextInput` state-style lowering notes (referenced by
  [RFC 016](rfcs/016-native-pattern-state-styles.md)).
- [`native-text-inheritance-baseline.md`](native-text-inheritance-baseline.md) —
  baseline measurements for Native text inheritance (referenced by
  [RFC 006](rfcs/006-native-text-inheritance.md)).
- [`responsive-leading.md`](responsive-leading.md) — explicit line-height
  ratios across responsive text-size breakpoints.
- [`showcase-timeout-investigation.md`](showcase-timeout-investigation.md) —
  retained timeout observations from the `0.3.0` showcase release checks.
- [`three-portable-fidelity.md`](three-portable-fidelity.md) — portable
  Three.js capability follow-ups under [RFC 004](rfcs/004-three-renderer-families.md).

# Measurements

Evidence committed alongside benchmarks, real-app audits, spikes, and compiler
slices. Individual file paths are kept stable because RFCs, design decisions,
package READMEs, and test suites link directly to them.

## Benchmarks and real-app audits

Start here for current, user-visible measurements:

- **AI-written screen accessibility benchmark (#3044):**
  [results](ai-a11y-benchmark-results.md),
  [protocol](ai-a11y-benchmark-protocol.md), and
  [machine-readable summary](ai-a11y-benchmark-summary.json).
- **Four-app accessibility corpus:**
  [a11y-corpus.md](a11y-corpus.md) (`pnpm measure:a11y`).
- **Bluesky `social-app` migration & build studies:**
  [bluesky-social-app.md](bluesky-social-app.md) and
  [bluesky-rnw-free-build.md](bluesky-rnw-free-build.md).
- **Compiler & build speed:**
  [compile-and-build-speed.md](compile-and-build-speed.md).
- **300-row screen mount and update cost (Web & Android):**
  [screen-render.md](screen-render.md)
  ([CSV](screen-render-2026-12-25.csv)).
- **Static text-contrast diagnostics:**
  [static-text-contrast.md](static-text-contrast.md).
- **Live data updates and focus stability (#3246):**
  [live-data-focus.md](live-data-focus.md).

## Component and platform measurements

- **Charts scale (SVG vs Canvas prerequisite, RFC 015):**
  [charts-scale.md](charts-scale.md).
- **Charts at density (many values to a pixel, #3241):**
  [charts-density.md](charts-density.md).
- **CodeBlock and Splitter (RFC 008 / RFC 009):**
  [code-block-android.md](code-block-android.md)
  ([JSON](code-block-android.json)),
  [code-block-preparation.md](code-block-preparation.md)
  ([JSON](code-block-preparation.json)), and
  [code-block-splitter-readers.md](code-block-splitter-readers.md).
- **Maps (RFC 022):**
  [maps-android.md](maps-android.md),
  [maps-ios.md](maps-ios.md), and
  [maps-web-bundle.md](maps-web-bundle.md).
- **WindowedTable (RFC 014):**
  [windowed-table-2026-11-20.csv](windowed-table-2026-11-20.csv),
  [windowed-table-production-2026-11-21.csv](windowed-table-production-2026-11-21.csv), and
  [windowed-table-windows-2026-11-21.csv](windowed-table-windows-2026-11-21.csv).
- **Native text inheritance (RFC 006 / Decision 013):**
  [native-text-inheritance-android.md](native-text-inheritance-android.md),
  [native-text-inheritance-ios.md](native-text-inheritance-ios.md),
  [native-text-inheritance-production.md](native-text-inheritance-production.md),
  [native-text-inheritance-static.md](native-text-inheritance-static.md),
  [text-inheritance-unified-corpus.md](text-inheritance-unified-corpus.md), and
  [text-inheritance-unified-cost.md](text-inheritance-unified-cost.md).
- **CLI & Native workflow budgets:**
  [hozo-add-copied-callers.md](hozo-add-copied-callers.md) and
  [native-development-budget.md](native-development-budget.md).

## Architecture and integration spikes

- **Expo UI native controls:**
  [expo-ui-spike.md](expo-ui-spike.md) and
  [expo-ui-controls-spike.md](expo-ui-controls-spike.md).
- **NitroUI compile target:**
  [nitro-ui-spike.md](nitro-ui-spike.md).
- **Native widget codegen (SwiftUI / Jetpack Glance):**
  [widget-codegen-spike.md](widget-codegen-spike.md).
- **Styling owner spikes:**
  [bottom-sheet-prepared-handle-spike.md](bottom-sheet-prepared-handle-spike.md) and
  [tabs-owner-spike.md](tabs-owner-spike.md).

## Historical compiler-order and styling-fact slice records

Most remaining files in this directory are per-slice verification records from
the completed canonical Tailwind ordering ([RFC 007](../rfcs/007-canonical-tailwind-order.md))
and styling-fact model ([RFC 010](../rfcs/010-one-styling-fact-model.md) /
[Decision 012](../decisions/012-where-the-styling-workstreams-meet.md))
workstreams. Rather than browsing them individually, start from their rollups:

- **Canonical Tailwind order (`tailwind-*.md`, `vite/metro/next-*.md`):**
  [canonical-tailwind-order.md](canonical-tailwind-order.md),
  [tailwind-order-coverage.md](tailwind-order-coverage.md),
  [tailwind-order-inventory.md](tailwind-order-inventory.md), and
  [tailwind-known-gaps.md](tailwind-known-gaps.md).
- **Styling-fact and owner-contract status (`*-gap-*.md`, `native-*-slots.md`, `web-candidate-*.md`, `owner-*.md`):**
  [styling-fact-status.md](styling-fact-status.md),
  [styling-fact-dashboard.md](styling-fact-dashboard.md),
  [owner-admission-policy.md](owner-admission-policy.md), and
  [manifest-candidate-capture.md](manifest-candidate-capture.md).

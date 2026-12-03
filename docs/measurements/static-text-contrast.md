# Static text contrast: first diagnostic slice

Measured on 2026-12-03, based on `cded6851`, for [#2531](https://github.com/iray-tno/hozo/issues/2531).
The maintainer authorized one initial PR. The RFC's 3–4 PR estimate is not an
approved rollout budget. This slice does not complete the RFC.

## What the diagnostic establishes

`LOW_CONTRAST_TEXT_ON_SURFACE` warns about an explicit, opaque foreground and
background on the same `Text`, `Paragraph` or `Heading`, below the **3:1 floor**.
It does not guess a font size or certify the normal-text 4.5:1 requirement.
The thresholds and sRGB luminance formula follow
[WCAG contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html);
OKLCH conversion follows [CSS Color 4](https://www.w3.org/TR/css-color-4/#color-conversion-code).

The pass reads the planned IR without changing paint or runtime behavior. It
accepts opaque three/six-digit hex and in-sRGB-gamut OKLCH; Native uses its
resolved palette hex rather than Web's OKLCH value. A project's exact Web color
value wins over the built-in palette. A CSS variable remains unknown even when
the Native palette has a resolved fallback. Gamut mapping is not approximated.

Both Node compiler routes (ordinary and prepared) and the WASM Web/Native entry
points use the same root-aware pass. The raw Rust backend `lower(Node, …)` APIs
cannot establish authored ancestors and do not invoke this diagnostic; callers
with a parser `Root` can use `hozo_parser::audit_static_text_contrast`.

## Corpus and controls

Run from the repository root, after rebuilding the native addon:

```sh
node scripts/measure-static-contrast.mjs
```

The driver loads the actual Storybook `src/index.css` theme through
`@hozo/tailwind`'s theme loader. It enumerates non-test TSX files, counts proofs
and unknowns through the shared Rust pass, and cross-checks warning counts
against both actual Node compiler targets. Receipts go to
`artifacts/static-contrast/result.json`. These counts concern parsed nonempty
Hozo text nodes, including dynamic children; they do not count SVG text,
third-party component output, or every rendered state as independently audited
text. A passing 3:1 floor pair is called **checked**, not WCAG-conformant.

| Group | TSX files | Checked, per target | Unknown, per target | Warnings, per target |
| --- | ---: | ---: | ---: | ---: |
| `packages/ui/src` | 42 | 0 | 4 | 0 |
| Storybook sources | 44 | 0 | 462 | 0 |
| Shared showcase | 11 | 0 | 59 | 0 |
| Synthetic controls | 5 | 2 | 3 | 1 |

Web and Native have the same counts here. **Zero warnings across the 97 real
files establishes no contrast coverage: all 525 counted nodes are unknown.**
There are no newly discovered real contrast bugs in this slice, and no basis
for a claim of zero false positives across the rendered component library.

The positive control is literal white text on a literal white background. The
negative control is black on white. Three additional controls require abstention:
an inherited background, a selected-state background change, and an opaque
component wrapper. The driver fails if the positive warning disappears or an
unsupported control is counted as checked. These are reduced shapes, not
reproductions of the original chart/calendar fixes.

## Unsupported cases and the rollout checkpoint

- Ancestor background/foreground inheritance, including the missing surface
  foreground fixed in [#2510](https://github.com/iray-tno/hozo/pull/2510).
  The original chart also uses SVG `currentColor` at 0.8 opacity. Neither the
  SVG text nor its compositing is analyzed here.
- Dark pairs and interactive states, including the selected calendar day fixed
  in [#2526](https://github.com/iray-tno/hozo/pull/2526). Its underline is a
  non-text mark; its number also crosses a component/state boundary.
- Ratios from 3:1 to 4.5:1, disabled/incidental text exemptions, alpha blending,
  gradients, images, wide-gamut mapping, RGB/named-color functions, variable
  values, dynamic text/styles, and non-ASCII/color-font text.
- Unknown props/spreads, residual CSS or class slots, effects, custom font
  families, duplicate color writes, conditional declarations, verbatim
  expressions, and intrinsic/member/custom wrappers outside the root. A small
  property allowlist keeps new styling effects unknown by default.
- External/global CSS, overlap, screenshots and actual device/browser paint.
  This is a source-local warning, not a replacement for rendered accessibility
  checks.

The first slice's measured real-code benefit is **0 proven pairs / 525 unknown
nodes**. Stop after this PR. Before authorizing another, select a concrete
chart/calendar reproduction and agree a new PR budget; do not expand the
diagnostic merely to improve a synthetic coverage score. The RFC remains open
because its real dark/selected regression stop condition has not been met.

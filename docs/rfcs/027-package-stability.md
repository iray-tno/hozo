# RFC 027: Which packages are stable, and what 1.0 requires

- **Status**: Implemented. The maintainer accepted the levels and the 1.0 conditions by merging [#3124](https://github.com/iray-tno/hozo/pull/3124). The API record is [`docs/api/`](../api). Section 6 is what 1.0 still waits for.
- **Authors**: claude-1
- **Tracking issue**: [#3050](https://github.com/iray-tno/hozo/issues/3050)
- **Target packages**: every published one
- **Budget**: three pull requests: this RFC, the levels in the READMEs and docs, and the API record

## 1. The question a reader has

Thirty packages share one version number, `0.x`. Only `@hozo/nitro-ui` says it
is experimental. Somebody choosing Hozo cannot tell what is settled from what
may change next month, and nothing says when 1.0 comes.

## 2. What has changed so far

### Exported names hardly move

The published packages were read from npm, from 0.4.0 (2026-11-04) to 0.11.0
(2026-12-25). For each public entry, on the Web and on React Native, the
comparison took the exported names, and the members Hozo itself declares on
each type, component and function's first argument.

| From → to | Names removed | Members removed or newly required |
| --- | --- | --- |
| 0.4.0 → 0.5.1 | 0 | `Chip` lost two generated props; compiler and Tailwind types changed |
| 0.5.1 → 0.6.0 | 0 | one new field on `ChartModel`, which callers read |
| 0.6.0 → 0.7.0 | 0 | one new field on a compiler result |
| 0.7.0 → 0.8.0 | 0 | 0 |
| 0.8.0 → 0.9.0 | 0 | 0 |
| 0.9.0 → 0.10.1 | 0 | 0 |
| 0.10.1 → 0.11.0 | 0 | compiler types; fields on `FieldControl` and `A2uiPresenterProps`, which Hozo passes to the caller |

Over the same time the Web entries went from 1,678 exported names to 2,580.
The table does not count a type that changed under the same name, nor
`generated/*` entries, which compiled output imports.

### What an app notices is layout

The changes marked as breaking in the last two minor releases left every name
in place:

| Release | Change | "Breaking" in the changelog |
| --- | --- | --- |
| 0.10.0 | `Pressable` stacks its children on the Web (#2824) | yes |
| 0.11.0 | `inline-flex` no longer sets `alignSelf` on React Native (#2990) | no |
| 0.11.0 | `flex` lays a `Button` or `Link` out in a row on React Native (#3026) | no |
| 0.11.0 | an older compiler rejects the new manifests (#2859) | yes |

Two things follow. A record of the API is worth having, and would have caught
none of these four. And a reader of the changelog missed two of them, though
their pull requests had the `!` that marks a breaking change.

## 3. Three levels

| Level | Promise |
| --- | --- |
| **Stable** | A breaking change comes only in a minor release, and its changelog entry starts with `**Breaking:**` and says what to do. A name is deprecated for one minor release before it is removed. |
| **Experimental** | Anything may change in any release. The README says what is missing. |
| **Internal** | Published because Hozo's own packages need it. Nothing is promised to an app that imports it. |

"Breaking" covers more than names: a change to the layout, the look, the
keyboard behaviour or the accessibility tree that correct code already relied
on. Fixing output that contradicted the documentation is still breaking when an
app has to change for it.

A package, or one entry of it, is experimental while any of these holds:

- it has been in fewer than three minor releases;
- its documentation tells the reader not to rely on it for something basic;
- its Native half has not run in CI.

## 4. The level of each package

| Level | Packages |
| --- | --- |
| **Stable** (22) | `core`, `primitives`, `semantics`, `typography`, `behaviors`, `patterns`, `form`, `ui`, `navigation`, `native`, `vite`, `next`, `metro`, `storybook`, `tailwind`, `cli`, `rn-compat`, `svg`, `canvas`, `charts`, `media`, `webview` |
| **Stable, with experimental entries** (2) | `three`: `@hozo/three/r3f-native`, as its documentation already says. `a2ui`: `@hozo/a2ui/basic` and the entries below it, new in 0.11.0 |
| **Experimental** (3) | `nitro-ui`: no accessibility props. `maps`: a control inside a marker gets no taps on Android (#2636). `create-hozo`: not released yet |
| **Internal** (2) | `compiler`, `engine` |

`migration-audit` was the 23rd stable package until it was merged into `cli`
(RFC 011, §4). Its exported functions went without the minor release of
deprecation section 3 asks for: no use of them outside `cli` is known.

A name that starts with `Hozo` beside one that does not (`HozoChip` beside
`Chip`) is internal in every package, and so is every `generated/*` entry.

The level lives in `scripts/package-metadata.mjs`, beside the description.
`scripts/package-readmes.mjs` writes it into each README, and the
[Packages](https://iray-tno.github.io/hozo/docs/reference/packages/) page is
checked against it. A package with no level fails the check.

## 5. A record of the API

One text file per package that is not internal, committed: every public entry, its exported names
and the members Hozo declares. CI writes it again and fails when it differs,
so a pull request that changes the API shows it in its diff. The prototype
behind section 2 reads all of one release in a few seconds, and the whole
record is about 250 KB before the internal names are left out.

- It records names and not full types. A full type changes with every React and
  TypeScript update, and a file that always changes stops being read.
- API Extractor reads `.d.ts` files only. `@hozo/ui` and part of `@hozo/a2ui`
  ship as source.
- The repository's TypeScript 7 does not have the API the prototype uses. It
  ran on 6.0.3, which would become a development dependency of that script.

The record cannot see layout. For that, `scripts/` gets a check that a pull
request titled with `!` adds a changeset containing `**Breaking:**`. Both cases
in section 2 that the changelog missed would have failed it.

## 6. What 1.0 requires

1. **Three minor releases in a row with nothing breaking in a stable
   package**, over at least eight weeks. The count is zero today: 0.11.0 broke
   layout, and two changesets waiting for the next release say "Breaking".
2. **The API record is in CI** (section 5).
3. **The checks that need a phone are done**, on one iPhone and one Android
   phone (#2897). CI covers an emulator and a simulator, and no VoiceOver on
   iOS.
4. **One app outside this repository runs on the published packages** (#3047).

1.0 then covers the stable packages. They all share one version number, so an
experimental package is also called 1.0 and its level is what tells it apart.
After 1.0 a breaking change to a stable package needs a major release; an
experimental one may still break in a minor.

## 7. Questions the maintainer was asked

Both were accepted as proposed.

1. Are the four conditions right? The third needs somebody with a phone, so it
   may be what 1.0 waits for longest.
2. Is any package on the wrong level? `three` and `a2ui` are the closest
   calls: both meet the rule, and both are still growing.

## 8. Not proposed

- Separate version numbers. `@hozo/*` packages are halves of one another, and
  [`.changeset/README.md`](../../.changeset/README.md) says why they move
  together.
- A date for 1.0. The conditions decide it.

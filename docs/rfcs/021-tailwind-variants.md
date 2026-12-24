# RFC 021: Tailwind variants

Status: implemented; every variant Tailwind defines compiles on the Web, and
on Native compiles or is reported with a reason. Moved out of
[decision 003](../decisions/003-which-variants-hozo-compiles.md), which keeps
the rules and why; this file says what each platform does now.

`crates/hozo_parser/src/tailwind_variants.rs` is generated from Tailwind by
`scripts/generate-tailwind-variants.mjs` and holds all 83 names. A class
whose variant is in that list and is not compiled is reported; a class that
was never Tailwind's (a project's `my-card`) is carried without a report.

## Web

Every name compiles, in single and stacked combinations. The conformance
suite (`packages/tailwind-conformance`) compares 29,403 combinations against
Tailwind's own output: 29,403 match, none mismatch and none are unsupported
(`snapshot.json`, `variants`).

Some still cannot match on a given element, because Hozo's element is not
the one the selector asks about. Those are reported as
`TAILWIND_VARIANT_CANNOT_MATCH` and compiled anyway, so a `group-*`,
`peer-*` or `has-*` around them still works:

| Variant | Matches only |
| --- | --- |
| `open` | an open `<details>`, `<dialog>` or popover |
| `details-content` | `Details`, which is a real `<details>` |
| `checked` `indeterminate` `default` | a checkbox, radio, option or default button; `indeterminate:` also `Progress`, a real `<progress>` |
| `autofill` `in-range` `out-of-range` and the other form states | `TextInput`, which is a real `<input>` |

Some arguments are carried rather than compiled and are reported:
`aria-[…]:` with anything other than `invalid=true`, such as
`aria-[sort=ascending]:`, and a named group or peer, such as
`group-hover/item:`. Each report names the compiled token it loses to.

## Native

React Native has no selectors, so a variant compiles where the element, its
props or the JSX around it supply the fact the selector would have asked
about. Where nothing does, the compiler reports `NOT_WIRED_ON_NATIVE` with
what would drive it.

| Family | Compiled on Native | Driven by |
| --- | --- | --- |
| Interaction | `hover` `active` `focus` `focus-visible` `focus-within` `has-*` `not-*` of those | `Pressable`, `Button`, `Link`, `TextInput`, and `Text` inside their interaction context |
| Enabled state | `disabled` `enabled` | a `disabled` prop on the same element |
| ARIA state | `aria-*` | `accessibilityState` on the same element |
| Data | `data-*` | a `data-*` prop on the same element |
| Relational | `group-*` from an interactive ancestor marked `group`; `peer-*` from a sibling marked `peer` in the same component | `HozoInteractionQuery` and the sibling's state |
| Structure | `first` `last` `only` `odd` `even` `nth-*` `nth-last-*` `empty` | the sibling position, read from the JSX tree at build time |
| Subtree | `*` `**` | the parent's classes forwarded to its children |
| Viewport | `sm`…`2xl`, `min-*`, `max-*`, `portrait`, `landscape` | window dimensions |
| Container | `@*`, `@min-*`, `@max-*` and `/name` | a component that measures itself |
| Settings | `dark` `motion-safe` `motion-reduce` `contrast-more` `inverted-colors` `ltr` `rtl` | the platform's own settings, read at run time |
| Platform settings | `reduce-transparency` `bold-text` `grayscale` `screen-reader` (not Tailwind's) | `AccessibilityInfo`; three have no CSS query, so these compile on Native only |
| Platform | `ios` `android` `native` `web` (not Tailwind's; NativeWind's names) | the build, and `Platform.OS` for which of iOS and Android |
| Form state | `required` `optional` `valid` `invalid` `user-valid` `user-invalid` `read-only` `placeholder-shown` | `TextInput`'s `required`, `aria-required`, `aria-invalid`, `readOnly`, `value`, and `HozoTextInput`'s touched state |
| Pseudo-element | `before` `after` `marker` `first-letter` `backdrop`; `placeholder` and `selection` colours | synthesized children on box and text hosts, list markers on `List`/`ListItem`, inline nested `Text`, `Dialog`'s backdrop, `placeholderTextColor` and `selectionColor` |
| Feature query | `supports-[…]` | evaluated at build time against Yoga and StyleSheet |
| Transition | `starting` | a `View` with a `transition-*` class, as the first frame `HozoAnimated` enters from (decision 007) |

Reported on Native, with the reason in the diagnostic:

- **Nothing on the platform to ask.** `print` `noscript` `forced-colors`
  `contrast-less` `target` `visited` `autofill` `file`. These are listed in
  `packages/tailwind-conformance/src/no-native-counterpart.ts`, which the
  conformance run checks against the compiler so the list cannot hide a
  variant Hozo compiles.
- **Not wired yet.** The six `pointer-*` and `any-pointer-*` queries,
  `inert`, `in-*`, `first-line`, and the element states `open` `checked`
  `indeterminate` `default` `details-content` `in-range` `out-of-range`.
- **Refused by decision 003.** The `-of-type` family: React Native has no
  tags, so there is no type to count.
- **Not visible to the build.** A structural variant on a component's root,
  or among siblings produced by `{items.map(…)}`, where the JSX does not say
  the position.

In the conformance suite's Native matrix, 20,872 of 29,403 combinations are
covered and 8,531 refused, of which 4,560 involve a variant in the
nothing-to-ask list; none is silently dropped (`snapshot.json`,
`nativeVariants`).

### Synthesized children and props

Several variants are impossible for a stylesheet but not for a JSX
compiler, so Native lowers them by writing JSX:

- **`marker:` on `List` and `ListItem`** adds an `aria-hidden` `Text` marker
  beside each item's content, numbering ordered lists when sibling ordinals
  are known, honouring a literal `content-[…]` and `content-none`.
- **`before:` and `after:`** add leading and trailing `aria-hidden` children
  with `pointerEvents="none"`, holding literal text for `content-['…']`.
  Void hosts (`TextInput`, `Image`, `Svg`, `FlatList`, `Dialog`, `Progress`,
  `Meter`, `Separator`) and dynamic `content` functions are reported.
- **`first-letter:` on text** splits static text into an inline nested
  `Text` at build time, and uses `HozoFirstLetter` for dynamic children.
  Only what an inline `Text` supports lowers (typography, colour,
  background, decoration, text shadow, opacity).
- **Form states on `TextInput`** read the authored props; without one they
  stay reported rather than guessing `false`. `required` is stripped on
  Native and emitted on the Web.
- **`supports-[…]`** applies a supported capability with no runtime cost;
  an unsupported progressive-enhancement branch is omitted with a warning,
  and `selector(…)` or an unknown feature is an error.

## Keeping this current

This table was checked on 2026-11-30 by compiling each of the 83 names for
Native on a set of hosts with and without their driving props, and reading
the diagnostics. A pull request that changes what a variant compiles to on
either platform updates this file; one that changes why belongs in
decision 003.

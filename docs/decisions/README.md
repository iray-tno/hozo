# Decisions

Design questions that were settled after enough investigation that redoing the
investigation would be wasteful — and that constrain what contributors may
change.

A record belongs here when all three hold:

- the answer is not obvious from the code, and the code alone would read as an
  arbitrary choice
- getting it wrong again is cheap and likely
- the reasoning depends on facts about someone else's system (React Native,
  the ARIA specification, a browser) that should be re-checked when that system
  moves

Each record states the decision, the evidence with file and line references so
it can be re-checked, what was rejected and why, and what would make it worth
reopening.

A decision answers one question and does not track what the code currently
supports; that belongs in the area's [RFC](../rfcs/README.md), which links
here for the reasoning. Both READMEs use one test for where a sentence
belongs: see [RFC or decision](../rfcs/README.md#rfc-or-decision).

A record changes in two ways:

- **Its evidence references are kept current.** When a file moves or is
  split, update the paths and lines. That is upkeep, not a new decision.
- **Its judgment changes only by amendment.** Add a dated section that says
  what changed and why, and leave the original text readable. A decision
  that is reversed rather than refined gets a new record, and the old one
  says which replaced it.

`proposal.md` is the design document — where Hozo is going. These are the
smaller questions that came up on the way, and their answers.

| | |
| --- | --- |
| [001](001-disabled-and-focus.md) | `disabled` means one thing, and it is not focusable |
| [002](002-what-hozo-abstracts.md) | What Hozo abstracts, and what it carries |
| [003](003-which-variants-hozo-compiles.md) | Which Tailwind variants Hozo compiles |
| [004](004-navigation-determines-role.md) | Navigation determines the role, not the component name |
| [005](005-a-value-is-not-content.md) | A control's value goes in the value channel, not in its content |
| [006](006-shipping-native-code.md) | Hozo may ship native code, in one optional package, behind a registered provider |
| [007](007-motion-is-written-as-classes.md) | Motion is written as classes, and Native learns `starting:` |
| [008](008-i18n-is-a-connection.md) | Hozo connects to an i18n library rather than being one, and the connection is a behaviour |
| [009](009-a-callers-class-sits-between-rest-and-state.md) | A caller's class beats a component's resting look and loses to its state; what the build can see, it compiles |
| [010](010-primitives-not-tags.md) | A module React Native can load writes primitives, not HTML elements |
| [011](011-styling-inputs-keep-their-own-cascade.md) | Styling inputs keep their own cascade; equal-weight inputs compose in JSX order |
| [012](012-where-the-styling-workstreams-meet.md) | Where the styling workstreams meet: the fixed points, and what counts as enough evidence |
| [013](013-text-inheritance-compiled-where-visible.md) | Native text inheritance: one rule, compiled where the build can see it, read at run time where it cannot |
| [014](014-one-record-per-file.md) | What one file tells the build about itself is one record, read once; a new cross-file fact is a new field |
| [015](015-parent-calc-stays-within-the-component.md) | Parent-relative `%` `calc()` stays within the component; cross-component layouts use `@container` |
| [016](016-breaks-and-links-inside-text.md) | A line break and a link inside text: `whitespace-pre-wrap`, `LineBreak`, and a link that becomes text inside text |
| [017](017-error-boundary.md) | Hozo ships an ErrorBoundary whose last fallback cannot be broken by Hozo |

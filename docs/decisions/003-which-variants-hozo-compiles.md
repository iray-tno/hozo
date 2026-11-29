# 3. Which Tailwind variants Hozo compiles

**Status:** settled; every variant Tailwind defines is compiled or refused with a reason
**Date:** 2026-08-24

## Three rules

They were arrived at one variant at a time and are worth stating together,
because each was learned by getting something wrong first.

**1. Carry what you cannot compile, and say which kind it is.**

An unrecognised class used to be deleted from the element — a project's own
`my-card`, and Tailwind's `group` and `peer`, which carry no styles and
exist to be selected against. Everything is carried now. But carried is not
working, so a class whose variant *Tailwind* defines and Hozo does not is
reported, while a class that was never Tailwind's gets nothing. Telling
those apart is what `scripts/generate-tailwind-variants.mjs` is for.

Implementing a variant is then what removes its diagnostic, rather than
someone remembering to edit a list.

**2. Do not implement a variant whose selector cannot match what Hozo
emits.**

`open:` and `checked:` are real Tailwind and deliberately unimplemented.
They compile to `:open` and `:checked`, which match a `<details>` and a
form control; `Dialog` becomes a component and no primitive is a checkbox
input. A faithful implementation would generate CSS that can never apply,
which is exactly what `disabled:` was before decision 001. Between a
diagnostic that says "not compiled yet" and a rule that silently matches
nothing, the diagnostic is the more useful answer — and the trap is worse
here than in plain Tailwind, because Hozo's audience writes
`<Pressable accessibilityRole="checkbox">` rather than `<input>`.

*Amended for `open:` (#1692).* `@hozo/semantics`' `Details` is a real
`<details>`, so `group-open:` on something inside it can match, and
refusing it did not leave it unstyled: it was carried to Tailwind, whose
rule sits in a layer, and a compiled unlayered `hidden` beside it won
whether the disclosure was open or not. `open:` is compiled now. Written
on a primitive itself it still cannot match, and that is reported as
`TAILWIND_VARIANT_CANNOT_MATCH`, the way a form-state variant off a
`TextInput` is.

*Amended for `checked:`, `indeterminate:` and `default:` (#1752).* The same
gap, for the same reason. No primitive becomes a checkbox, a radio or a
submit button, but the page around Hozo's elements can have one, and
`peer-checked:` beside it or `has-checked:` around it can match. Refused,
they were carried to Tailwind and lost to any compiled base that set the
same property. Measured in Chromium: with `bg-white` compiled,
`peer-checked:bg-blue-500` in `@layer utilities` stayed white with the box
checked, and compiled it turned blue. They are compiled now. On a primitive
itself they are reported as `TAILWIND_VARIANT_CANNOT_MATCH`, except
`indeterminate:` on `Progress`, a real `<progress>` that matches while it
has no `value`. React Native has none of these elements and reports them as
not wired; `aria-checked:` is the spelling that works on both platforms.

*Amended for the last nine (#1777).* The three `pointer-*` and three
`any-pointer-*` queries, `inert`, `in-*` and `details-content` had the same
gap. They are compiled now. `inert:` is reported nowhere: no primitive
writes `inert`, but `[inert] *` matches under an ancestor the page marks.
`details-content:` matches only a `<details>`, which `Details` is, so
anywhere else it is reported as `TAILWIND_VARIANT_CANNOT_MATCH`. So is
`open:`, which had been reported on `Details` too, where it matches.

What is left of this rule is its warning. Any variant Hozo does not compile
is carried to the project's Tailwind, where it loses to a compiled token
that sets the same property. So the `TAILWIND_VARIANT_NOT_SUPPORTED` report
names that token and the property.

**3. A concept one platform has is better implemented there and named
absent on the other than left out of both.**

`peer-…:` is a sibling selector and React Native has no selectors. `print:`
means nothing on a device. Both compile for Web and are reported on Native.
The alternative — refusing to compile them anywhere — makes Hozo worse at
Web to no one's benefit.

## What is compiled today

| | |
| --- | --- |
| Interaction | `hover` `focus` `focus-visible` `focus-within` `active`/`pressed` `disabled` `enabled` |
| Structure | `first` `last` `only` `empty` `odd` `even` `nth-*` `nth-last-*` and the `-of-type` spellings of all of these |
| Breakpoints | `sm` `md` `lg` `xl` `2xl`, and `min-…`/`max-…` at a named breakpoint or an arbitrary length |
| Container | `@3xs`…`@7xl`, `@min-…`/`@max-…`, arbitrary lengths, and the `/name` form of each |
| Colour scheme | `dark` |
| ARIA state | `aria-busy` `aria-checked` `aria-disabled` `aria-expanded` `aria-hidden` `aria-pressed` `aria-readonly` `aria-required` `aria-selected` |
| Relational | `group-…` `peer-…` `in-…` `has-…`, wrapping any of the above |
| Environment | `motion-safe` `motion-reduce` `portrait` `landscape` `inverted-colors` `ltr` `rtl` `contrast-more` `contrast-less` `forced-colors` `print` `noscript` `pointer-fine` `pointer-coarse` `pointer-none` `any-pointer-fine` `any-pointer-coarse` `any-pointer-none` |
| Platform setting | `reduce-transparency` `bold-text` `grayscale` `screen-reader` — not Tailwind's; see below |
| Compositional | `not-…` `data-…` `supports-…` |
| Form state | `required` `optional` `valid` `invalid` `user-valid` `user-invalid` `in-range` `out-of-range` `read-only` `placeholder-shown` `autofill` |
| Subtree | `*` `**` |
| Pseudo-element | `before` `after` `placeholder` `selection` `marker` `first-letter` `first-line` `file` `backdrop` `details-content` |
| Element state | `open` `checked` `indeterminate` `default` `inert` |
| Document | `target` `visited` |
| Transition | `starting` |
| Arbitrary | `[&_p]:`, `[@supports…]:` |

The platform-setting row is the one place Native compiles more than Web
does: three of those four have no CSS query at all. Everywhere else it is
the other way round, and Native compiles all of the above except `peer-…`,
`in-…`, `has-…`, unsupported `not-…` predicates, `data-…`, `supports-…`, `focus-within`, `target`,
`visited`, the `-of-type` family, the form states other than `read-only`,
the element states, every pseudo-element, `contrast-less`, `forced-colors`, `print`,
`noscript` and the pointer queries, and reports each one it cannot. Container queries it does compile, through a component
that measures itself. `starting` it compiles on a `View` that also has a
`transition-*` class, as the first frame `HozoAnimated` enters from
(decision 007), and reports elsewhere.

The structural family is where the two platforms differ most interestingly.
React Native has no selector engine, so `:nth-child()` cannot be asked at
runtime — but a sibling position is a fact about the JSX tree, and the
compiler is reading that tree. So Native answers the question earlier
instead of never, and `odd:bg-…` — one class on Web and a manual index
check in React Native — works on both. It reports rather than guesses
wherever the tree does not say: a `{items.map(…)}` sibling may render
nothing or a hundred elements.

The `-of-type` spellings are the exception, and were nearly refused
outright. `:nth-of-type` counts only siblings sharing this element's tag,
and in a Hozo tree that tag is Hozo's choice rather than the author's.
They compile on Web anyway: the selector does match, Hozo's tag choice is
documented behaviour, and rule 2 is about selectors that *cannot* match
rather than ones whose meaning has a dependency. On Native they are named
absent, because there the tag was never chosen at all.

An exact static subset would be possible if the compiler could prove
the concrete **Web host tag** of the target and every direct DOM sibling.
Hozo component identity is not a substitute: `Heading` at levels 2 and
3 emits different tags, while a destination-bearing `Button` and a
`Link` can both emit anchors. Opaque children and dynamic host choices
invalidate that proof. Native keeps the diagnostic rather than counting
Hozo primitives as types or building a runtime mirror of Web's DOM.

`crates/hozo_parser/src/tailwind_variants.rs` is generated from Tailwind
and holds all 83 names; the conformance suite compares 22446 single and
stacked combinations against Tailwind's own output, with nothing
unsupported and nothing mismatched.

## One variant can be more than one rule

The backend returned a single `(at-rules, selector)` per condition, and
that shape decided which variants existed. `not-hover:` was refused for
it — Tailwind writes the selector negated *and* `@media not (hover: hover)`
for a device where nothing is ever hovered, and there was nowhere to put
the second rule. It was recorded here as a deliberate gap.

It was not a fact about the variant. `marker:` made that plain: Tailwind
writes it as four rules — the element's own `::marker`, a descendant's, and
both again under Safari's `::-webkit-details-marker` — and `selection:` as
two. Three variants wanted the same thing, so the backend returns a list
now, and stacking is a product: `hover:marker:` is hover's one shape times
marker's four.

Lifting it closed the last hole. `not-hover:` compiles.

On **Native**, `hover:` and `not-hover:` read opposite sides of the same
Pressable/Button event state. No hover event means the negative style
applies, including on touch-only devices; a delivered hover-in suppresses
it until hover-out. Pressing alone does not mean hovering. Text descendants
reuse their nearest owner's context, including inherited raw text, rather
than growing independent hover listeners. Negation alone enables that owner
and the existing interaction transition path. A plain View or standalone
Text has no readable hover owner and is still refused.

`active:` and `not-active:` similarly read opposite sides of RN's existing
`pressed` state, including stacked breakpoint/prop conditions. A host-only
pressed style stays in RN's style callback: negation adds no listener,
subscription or enhanced host. Inherited raw labels and explicit Text need
the existing interaction provider, even on ordinary Button/Pressable, so
their styles are actually consumed rather than merely emitted. Descendant-only
pressed styles enable the nearest owner; a nested control never borrows its
parent's pressed state. Negation-only transitions reuse the existing drivers.
Standalone View/Text predicates remain refused in both directions, not treated
as false and then made unconditionally true by negation. This adds no negated
group/peer contract.

Destination-bearing controls keep `HozoLink` and its navigation semantics
(decision 004). When their own styles or descendant text need interaction
state, the compiler selects `HozoPressable` as that link's host. The existing
event machine then supplies hover, focus, focus-visible and pressed state,
including supported stacks, negation and inherited raw labels. Navigation,
prefetch, cancellation and refs still pass through the same link adapter.
Opacity and transforms use the existing native-driver transition path;
colours use its JS driver. A plain link (including a pressed-only host style)
retains RN's Pressable without importing the enhanced host or its animation
machinery. Nested links stop the owner scan and never borrow an outer
button's state; descendant-only state enables the nearest link instead.

Container measurement preserves the selected host instead of replacing it
with a View. `HozoContainer` receives the compiler's host (`Pressable`,
`HozoPressable`, `TextInput`, `ScrollView`, or the existing animation helper)
and adds only a provider and the composed `onLayout` callback. A control
declaring `@container` remains a control: its events, role, ref, function
style/children and interaction context survive. No extra layout node or
second interaction machine is introduced. The querying element's boundary
stays outside its own provider, so it still cannot query itself.

An ordinary View container uses the default host. Destination-bearing
controls retain `HozoLink`, including its navigation behavior and selected
interaction host; measurement does not add a second state machine.

Hosts without a single forwarded layout event (Modal/Dialog, non-layout
SVG nodes) and identity-sensitive compound parts (Summary, dynamic RubyText)
are diagnosed instead of being replaced with a fake box. Put a container
View inside or around those parts. Their dedicated adapters remain separate
work, not a reason to change their semantics here.

This is a platform-shaped interaction contract, **not CSS capability
parity**. Web retains Tailwind's `:not(:hover)` / `not (hover: hover)`
branches. React Native exposes no equivalent primary-input media query, so
Hozo does not guess capability from the OS, pointer type or a timer. On a
hybrid device whose browser reports primary-input `hover: none` but whose
Native Pressable receives hover events, the backends can differ. Native
coverage measures usable lowering in a supported context, not CSS fidelity.
Negated group/peer selectors are not added by this contract.

The lesson is worth keeping separate from the rule it revised: a refusal
whose reason is "the compiler has no way to say that" is a note about the
compiler, and belongs in a different category from one whose reason is
"the platform cannot do that". Only the second kind is settled.

## A class whose variant is not compiled must not be read as a utility

Its own rule, because it was got wrong and the way it failed is the
reason the first rule above is worded as it is.

An unrecognised variant leaves its own text in front of the utility.
Handing the whole token to the utility parser lets that text be read as a
*value*: `placeholder-shown:bg-blue-500` matched the placeholder-colour
family with `shown:bg-blue-500` as the colour, and emitted a rule for a
pseudo-element nobody asked about, naming a custom property whose name
contains a colon.

No diagnostic fired, because a diagnostic is what happens when a class
produces nothing — and this produced something. So "carry what you cannot
compile" needs a companion: **know that you cannot compile it before the
utility parser gets a chance to disagree.** The test is a colon left at
the top level once every variant Hozo knows has been stripped, in
`tailwind::has_unstripped_variant`, and both the `className` path and the
project-wide scan ask it.

## The breakpoints are written as ranges

`sm:` compiled to `@media (min-width: 640px)` where Tailwind v4 writes
`@media (width >= 40rem)`. Two spellings of one query, and the conformance
suite folded them.

`max-…:` is what settled it. The old spelling has no exact opposite: the
convention is `@media (max-width: 767.98px)`, which leaves a hundredth of a
pixel unstyled and picks that number out of the air. The range syntax says
`(width < 768px)` and means it. So both directions use it now — which is
also what Tailwind writes, inside the browser baseline Tailwind v4 already
requires.

What is left for the suite to fold is the unit, and only the unit.

`min-<breakpoint>:` parses to the same condition as the bare breakpoint
rather than to a width, because Tailwind emits identical CSS for the two.
That is not tidiness: it is what lets React Native answer `min-md:` from
its cheap bucketed hook instead of a threshold.

On Native, an arbitrary threshold gets `useHozoWidthAtLeast(500)`, and
`max-…:` is that hook negated. It costs no more than the buckets do: the
hook's snapshot is the predicate rather than the width, so React skips
every resize that doesn't cross the threshold. Native supports `px` and
`rem` for both viewport and container thresholds, including fractional
values. On Native, one rem is Hozo's fixed 16 logical pixels, as for other
Native rem lengths; this is not scaled by the device's font settings.
Web leaves authored `rem` thresholds to CSS, so browser font settings can
move the boundary. Units without a supported Native reference remain
diagnosed.

Arbitrary thresholds are not rounded. Native container measurements still
retain their existing settling tolerance: a change of less than 0.5 logical
pixels from the stored layout width is ignored, even near a threshold.

## The container scale is not the viewport scale

Five names appear in both lists and none of them mean the same width.
`@sm` is 24rem where `sm` is 40rem; the container scale runs `@3xs` at
16rem to `@7xl` at 80rem, and the viewport one runs `sm` at 40rem to
`2xl` at 96rem. Two scales sharing five names is a trap worth stating
rather than leaving to be discovered, and it is why the two are separate
conditions in the IR rather than one with a flag.

They also resolve against different things, which matters more than the
numbers. A window has one width the runtime already knows. A container
has a width only the element itself can report, so React Native needs
`onLayout` and a context where the viewport needed a hook — different
machinery for what reads like the same question.

That machinery is two components, and the split is forced by React rather
than chosen: a component cannot read a context whose provider it renders,
so the element that *is* a container and the element that *queries* one
cannot be hooks in the same function body. `HozoContainer` measures and
provides; `HozoContainerQuery` consumes through a render prop and renders
no element of its own — putting a View in the way would change the layout
being measured.

The guard tests for a width before comparing one, and that is not
defensiveness. CSS says a query with no applicable container is unknown,
and matches nothing in *either* direction. Treating that as false and then
negating it would apply `not-@md:` where there is no container at all.

Negated container queries now compile on both backends. Web writes
`@container main not (width >= 448px)`, keeping the optional lookup name
outside the negation. Native keeps `width !== undefined` and negates only
the comparison, inside the same `HozoContainerQuery` render prop. A
measured zero remains a width; a missing name, an unmeasured ancestor, or a
container querying itself does not become one through negation. Repeated
negation preserves that distinction too.

This adds no measurement source or subscription. Named sizes, pixel
thresholds and stacked supported predicates reuse the existing context;
negated width targets can use the existing `View` transition path. Text
inherited onto a raw string needs the same query boundary, just as an
explicit `Text` does. Unsupported units remain reported, not guessed.

Named container sizes are resolved to px, as Tailwind's named viewport
breakpoints already were. An authored `@min-[40rem]:` keeps its CSS unit
on Web and uses the fixed rem baseline on Native.

## `*:` moves the styled element, and off the Web that loses something

`group-` and `peer-` move the *condition* onto another element and style
this one. `*:` and `**:` are the mirror: the condition stays and the
styled element moves. Which is why they compose by the same fold and need
no list of combinations — `hover:*:` is the children of a hovered element
and `*:hover:` is the hovered children, from the order alone.

A selector states which element each half is about. Handing the style down
to the children, which is the only thing React Native can do, does not.
So the condition is split at the marker, and the half in front of it is
kept only when it is *ambient*: a media query, the colour scheme, a
container width. Those are answered by a hook declared once for the whole
component, so a child reads the binding the parent would have read. An
elemental half — `hover:*:` — is about the parent as an element, and
there is no way to hand that down short of the interaction context
`group-` uses. It is reported.

Reported rather than quietly turned into `*:hover:`, which is the thing
worth being careful about: those are different rules, and a compiler that
silently swaps one for the other is worse than one that refuses.

## Rule 2 is about the element, not only the variant

The form states sharpened it. `required:`, `invalid:`, `read-only:` and
the rest compile to pseudo-classes that match a form control, and Hozo's
`TextInput` is a real `<input>` — so the selector matches something.
Refusing them outright would fail rule 3: a concept one platform has is
better implemented there than left out of both.

But on a `View` the same class is exactly what rule 2 warns about: correct
CSS, generated, applying to nothing, silently. So the refusal moved down a
level. The variant compiles; the *element* is reported, by name, with what
it became on Web and why the selector cannot reach it.

`group-invalid:` and `has-[:invalid]:` are not reported, and the reason is
the same one that decides which variants `group-` may wrap: they move the
question onto a different element, and whether *that* one is a form control
is not something this element's primitive can answer.

`checked:`, `indeterminate:` and `default:` stayed refused everywhere until
#1752, because no Hozo primitive becomes a checkbox, a radio or a form's
default button. They now take the same route as the form states: they
compile, and the element is reported. `indeterminate:` on a `Progress` is
not reported.

## A denominator can shrink without saying so

The variants section reported "0 mismatches" across a number that had
quietly stopped including nine of the variants its own list names. Every
one with a bracket — `data-[state=open]`, `has-[:focus]`,
`supports-[display:grid]`, `nth-[2n+1]`, `min-[500px]`, `max-[40rem]`,
`@min-[400px]` — plus `*` and `**`.

One function was doing two escapes. A class name was escaped for CSS and
the result used as a regular expression, which happens to work for `:` and
`@` and does something else entirely for the characters a regex reads as
syntax: `[` opens a character class, `*` and `+` are quantifiers.

The failure mode is what makes it worth a section. A candidate whose rule
is not found is dropped for producing none — so the total goes down, every
remaining comparison passes, and the report is *correct about everything
it looked at* while silent about what it had stopped looking at. Three
separate additions in one sitting were reported as verified against a
denominator that never contained them.

The escapes are separate now, and there is a test per metacharacter. But
the fix that matters is the other one: `buildVariantCatalog` throws when a
variant in its list produced no case at all. A denominator is allowed to
be small; it is not allowed to shrink quietly.

The repaired count is 22446 where the reported one was 17100. A third of
the measurement was missing, and every number printed about it was right.

Fixing the search then exposed two more faults in the extractor, both
about `@supports` and both invisible until now because they were
symmetric. A nested `@supports` was folded into its enclosing rule even
when it added a property the rule did not have — correct for the
progressive enhancement Tailwind writes gradients with, where the same
property is restated, and wrong for `before:supports-[display:grid]:flex`,
where folding claims a `display` that only exists under the condition. And
a *top-level* `@supports` was classified as folded too, dropping its
at-rule from every rule inside it. That one had been wrong for as long as
it had existed, in both directions at once: Tailwind writes
`supports-[…]:flex` at the top level, so both sides lost the same thing
and the comparison passed. It stopped being symmetric the first time
Tailwind nested one and Hozo did not.

That makes five, counting `getClassList()` not enumerating variants and
`extractRules` not reading CSS nesting. Every one of them was found while
looking for something else, and in every one of them Hozo's output was
already correct. The pattern is stable enough to plan around: when a new
variant appears not to match, check the ruler before the thing measured.

## What "relatable" means, and how it was got wrong

`group-` and `peer-` wrap whatever variant follows, by recursion rather
than by a list of combinations. Which variants can be wrapped is decided by
`Condition::is_elemental`, and that was first written as *"is this about
the element rather than the environment"*.

Nearly right. Tailwind allows `group-rtl:` and refuses
`group-motion-reduce:`, because text direction is **inherited** — an
ancestor can be in a right-to-left subtree while this element is not. So
the criterion is the form and not the subject: relating means moving a
condition onto a different subject, and only a selector has one to move. A
media query wraps the rule and names nobody.

Found by asking Tailwind rather than by reasoning, which is the pattern for
everything in this file.

## What is left

Groups ② through ⑤ are done. None of Tailwind's 83 names is refused
any more. `open`, then `checked`, `indeterminate` and `default`, were the
last four, compiled in #1692 and #1752 (see rule 2).

Container queries are a feature of their own and are done.

This section used to say that, with `visited:` and `starting:` compiled,
nothing was left unbuilt. That was not true when #1752 checked each name
against the parser: nine were still carried. They were compiled in #1777,
and asking the parser about every name Tailwind defines now finds none
carried except the functional ones, which need an argument to be a variant
at all.

Some arguments are still carried and reported: `aria-[…]:` with anything
other than `invalid=true`, such as `aria-[sort=ascending]:`, and a named
group or peer, such as `group-hover/item:`. Each report names the compiled
token it loses to. They are backlog, not decisions.

## `@starting-style` is an at-rule that is not a query

`starting:` compiles to `@starting-style` — the value a property has for
its first frame, so a transition has somewhere to start. Structurally it
is an at-rule around the rule, which is exactly what `md:` and
`supports-[…]:` are, and it nests the same way: Tailwind writes
`md:starting:` as `@media` around `@starting-style` and `starting:md:` as
the reverse, and the fold that composes stacked variants already gets that
right without knowing what either one means.

The difference shows up at the edges. `not-starting:`, `has-starting:`,
`group-starting:` and `peer-starting:` all emit nothing in Tailwind, and
the reason is not a gap — it is that `@starting-style` asks nothing. It
describes a moment in the rendering process rather than a condition on an
element, so there is no state to select the absence of and no element to
select it on. "When this is *not* the first frame" is every other frame,
which is the unprefixed utility.

Hozo had one predicate where it needed two. `is_ambient` meant "contributes
an at-rule", and `not-`/`has-` were gated on it because until now every
at-rule condition was also a question. `is_queryable` is that second
predicate: every ambient condition except this one. Splitting them is what
makes the four refusals fall out of the parser instead of being a list
somebody has to keep.

## `visited:` compiles, and the browser throws most of it away

The rule that decides this is rule 2 — do not implement a variant whose
selector cannot match what Hozo emits — and `visited:` looks like a case
for it right up until you notice the selector matches fine. `:visited`
matches the link. It is the *declarations* the browser discards.

History is private, and a `:visited` style that changed anything observable
would leak it: layout would leak it through element sizes,
`getComputedStyle` would hand it over outright, a background image would
leak it through the request. So engines resolve `:visited` against a short
list of colour properties and drop the rest — and paint the survivors with
the alpha channel forced opaque, so a half-transparent colour cannot be
told from an opaque one.

That is a third shape of "this will not do anything", and it needed a third
diagnostic. `TailwindVariantNotSupported` is about Hozo and says *not built
yet*. `TailwindVariantCannotMatch` is about the element and says *the rule
will never apply here*. `VisitedStyleIgnored` is about the browser: the
variant is built, the rule applies, and the declaration is discarded
anyway. The fix is unlike either neighbour's — nothing to add and nothing
to build, only a different utility to reach for.

The CSS is emitted regardless, matching Tailwind byte for byte. Hozo's job
here is not to second-guess the oracle; it is to say out loud what the
oracle does not.

One consequence worth stating, because it is the kind of thing a narrower
implementation gets wrong: the restriction is on the *rule*, not on the
element. A selector that mentions `:visited` anywhere has its declarations
filtered, so `group-visited:p-4` is filtered too — and so is
`not-visited:p-4`, because if the negation were unrestricted the two halves
could be compared and the history read back out of the difference.

## Settled since

**`contrast-more:` on Native.** Compiled, from both platforms' settings.

This was recorded as open pending a device, and most of it did not need
one. React Native's `AccessibilityInfo.d.ts` declares the whole surface,
and reading it answered two of the three questions outright: iOS reports
Increase Contrast through `isDarkerSystemColorsEnabled` with a
`darkerSystemColorsChanged` event, Android reports high-contrast text
through `isHighTextContrastEnabled` with `highTextContrastChanged`, and
neither platform exposes a *reduce* contrast setting at all.

The argument that settles it is about iOS. `isDarkerSystemColorsEnabled`
is not "system chrome" as recorded here — it is
`UIAccessibilityDarkerSystemColorsEnabled`, the Increase Contrast toggle,
and it is the same OS setting Safari writes `prefers-contrast: more` from.
So on iOS the two backends do not merely approximate each other: they read
one switch. A component styled with `contrast-more:` behaves the same in a
WebView and in a native screen, which is the contract this project exists
to keep.

Android's is narrower — text only — and is read as the nearest thing that
platform has rather than left unanswered, which would have made the
variant iOS-only in practice. The two are separate facts combined at read
time, not one store written twice: sharing one would let two asynchronous
reads race, and on a device where one method is missing the answer would
depend on which landed last.

**`contrast-less:` stays Web-only**, and that is an answer rather than a
pending one. Neither iOS nor Android has a reduce-contrast setting, so
there is nothing for React Native to report and the diagnostic is correct.

What a device would still add: whether Chrome on Android maps
high-contrast text to `prefers-contrast: more`. If it does not, an Android
user gets the style on Native and not on Web — a divergence in the
direction of doing more for the setting rather than less, which is the
better way to be wrong about an accessibility preference.

## `data-hozo-*` is Hozo's, and the compiler says so

Hozo emits `data-hozo-disabled`, `data-hozo-cond-*`,
`data-hozo-pointer-events`, `data-hozo-hide-scrollbar` and
`data-hozo-horizontal`, and `data-[…]:` lets an author select on any of
them. (`data-hozo-cond-*` has since become a class, `hozo-cond-*`: an
element the compiler keeps as a component did not render the attribute,
#883. The name is still a pair of source offsets, and still private.) This was recorded as open, with a test for settling it: one concrete
case of someone needing to select on Hozo's own state and having no other
way to ask.

Looking for that case is what settled it, in the opposite direction.

There is none, and the reason is stronger than "we could not think of
one". Every state worth selecting on is already reachable through a
variant that compiles to the **identical** selector:

```
disabled:opacity-50              →  .hozo-0[data-hozo-disabled]
data-[hozo-disabled]:opacity-50  →  .hozo-0[data-hozo-disabled]
```

The other four are not user state at all. `pointer-events` and
`horizontal` carry back a value the author wrote as a prop a moment
earlier, so selecting on the attribute is asking Hozo to repeat something
they already know. `hide-scrollbar` is internal to how a `ScrollView`
lowers.

And one member of the family cannot be an interface under any policy.
`data-hozo-cond-142-197` is named after a pair of **source byte offsets** —
adding a blank line above the element renames it. A namespace that already
contains something nobody can depend on is not one anything should be
depended on from.

So: private. The counter-argument recorded here — that an attribute in
shipped HTML is observable whatever the documentation says, and telling
people not to use what they can see needs a migration story behind it — is
answered rather than dismissed. The migration is one token, because the
variant that replaces it emits the same selector.

The compiler warns rather than staying quiet, and that is a deliberate
exception to the rule that a diagnostic must not fire on working code. It
*is* working code today. It is also code with a one-token fix, sitting on
something a release may remove — and for the `cond-` family it is already
broken in a way nothing has noticed yet. The message names the replacement
where there is one and says there is nothing to select on where there is
not.

Only the `hozo-` prefix is claimed. `data-[state=open]:` is the project's
own and always was, and `data-[hozolike]:` is somebody else's attribute
that happens to begin with the same letters.

## The four settings React Native reports and Tailwind cannot name

`reduce-transparency:`, `bold-text:`, `grayscale:`, `screen-reader:`.

Decision 002 rejected inventing vocabulary. These are not invented:
Tailwind ships `@custom-variant` precisely so a project can add names, so
using one is taking an offer rather than making something up. They are
spelled the way Tailwind spells the environment variants it does have —
after the user's setting (`motion-reduce`, `inverted-colors`) rather than
after the CSS.

`grayscale:` shares its name with the filter utility. That is the
arrangement `contrast-more:contrast-125` already has and it reads
unambiguously for the same reason: a variant is what comes before the
colon.

`reduce-transparency:` turned out to be the surprise. It is a real media
query — `prefers-reduced-transparency` — that Tailwind has no variant for,
so it was uncovered on *both* platforms rather than being a Native-only
concession. Adding it is a gap closed on Web too.

The other three cannot be asked from CSS, and the reasons differ enough
that the diagnostics say different things. `bold-text` and `grayscale` are
absences: iOS settings with no query. `screen-reader` is a **refusal**.
There is no media query for whether assistive technology is running and
the platform declines to add one, because it would be a strong
fingerprinting signal against exactly the people least able to avoid being
identified. Those are different facts and only one of them might change,
so the message distinguishes them.

That inverts the asymmetry every other variant here has. Everywhere else
the Web has the richer vocabulary and React Native is the platform that
cannot answer; `screen-reader:` is the one case where Native knows
something the Web has decided not to know. Rule 3 decides it the same way
regardless — implemented where the platform has it, named absent on the
other — and this is the first time the refusal has pointed at Web, which
is why `NotWiredOnWeb` exists at all.

Worth stating for anyone reaching for `screen-reader:`: making a screen
differ when assistive technology is present is usually a mistake, because
it produces an experience nobody else can see, describe or review. The
legitimate use is content that is *only* for screen readers, and `sr-only`
says that on both platforms without a variant.

**A project has to declare them.** Hozo compiles these four whether or not
the project's stylesheet does, because Hozo generates its own scoped CSS.
Tailwind will not, so an element on the fallback path — one whose classes
Hozo could not resolve statically — gets nothing for them. A project using
these should add the matching `@custom-variant` lines to its entry
stylesheet; only `reduce-transparency` produces CSS on Web, so it is the
only one where the difference is visible.

## Compiler-synthesized Native variants

Several variants originally listed as having no React Native counterpart are
not impossible because the platform lacks the concept; they are impossible
only for a *stylesheet* that cannot synthesize JSX or inspect props. Because
Hozo is a JSX compiler, four families now lower genuinely on Native without
faking browser engines:

- **`marker:` on `<List>` and `<ListItem>`** synthesizes an `aria-hidden`
  `<Text>` marker child beside each item's content (numbering ordered lists
  when sibling ordinals are statically known, honouring string-literal
  `content-[...]` and `content-none`, and refusing dynamic CSS `content`
  functions or non-list elements).
- **`required:`, `optional:`, `invalid:`, `valid:`, `user-invalid:`, and
  `user-valid:` on `<TextInput>`** read authored `required` / `aria-required`
  and `aria-invalid` props on `TextInput` (stripping `required` on Native
  while emitting it on Web) and gate `user-invalid:` / `user-valid:` on
  `HozoTextInput`'s `touched` state (set on blur or text change). Without an
  authored driver prop they stay refused rather than guessing `false`.
- **`first-letter:` on text primitives** splits static literal text at
  compile time into an inline nested `<Text>` span (zero runtime wrapper),
  and uses a dedicated `HozoFirstLetter` leaf for dynamic children. Only
  properties React Native's inline nested `<Text>` actually supports
  (typography, colour, background, decoration, text shadow, opacity) lower;
  box/layout utilities (`flex`, padding, margin, borders) remain refused.
- **`before:` and `after:` on box containers and text primitives** synthesize
  leading/trailing `aria-hidden` `<View>` / `<Text>` / `<HozoInteractionView>`
  / `<HozoText>` children with `pointerEvents="none"` for empty decorative
  boxes and literal text for `content-['...']`. Void hosts (`TextInput`,
  `Image`, `Svg`, `FlatList`, `Dialog`, `Progress`, `Meter`, `Separator`) and
  dynamic CSS `content` functions remain refused.
- **`supports-[...]:` and `not-supports-[...]:`** evaluate at compile time
  against React Native's known Yoga / StyleSheet capability. Supported
  capabilities (`supports-[display:flex]:`, `supports-[gap:1px]:`,
  `not-supports-[display:grid]:`) apply with zero runtime overhead;
  unsupported progressive-enhancement branches (`supports-[display:grid]:`)
  omit the style with a non-blocking warning so cross-platform source builds
  cleanly without silent drops; browser-only `selector(...)` / unknown
  feature queries error.

What remains in `NO_NATIVE_COUNTERPART` is the narrow set of eight variants
whose underlying concept truly does not exist on React Native (`print`,
`noscript`, `forced-colors`, `contrast-less`, `target`, `visited`,
`autofill`, `file`).

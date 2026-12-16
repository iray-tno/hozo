---
title: "Accessibility"
description: "ARIA as the vocabulary, checked at build time, and what is read by real screen readers."
sidebar:
  order: 5
---

ARIA is the vocabulary. React Native has supported the `role` prop since
0.71, so a single `role="switch"` means the same thing to both backends;
`accessibilityRole` is still accepted and mapped where the two differ
(`header` → `heading`, `search` → `searchbox`, `image` → `img`,
`adjustable` → `slider`).

The role table is generated from
[`aria-query`](https://www.npmjs.com/package/aria-query) — the machine-readable
ARIA specification that `eslint-plugin-jsx-a11y` and Testing Library read —
rather than hand-kept, so it cannot quietly drift. With it the compiler can
say more than "that is not a role":

- an abstract role (`role="widget"`) is named as one, not rejected as unknown
- a role used without the states or properties it is meaningless without is
  reported as an incomplete pattern
- a role with no Web equivalent is reported rather than silently dropped

To keep a subtree on the page but out of reach, give the `View` or container
around it `inert`: a closed drawer, an off-screen slide, or a copy drawn only
to be measured. No press, focus or screen reader enters it. `aria-hidden` on
its own leaves the controls inside in the tab order, and the compiler warns
about that. React Native has no `inert`, so the compiler writes the props that
stop touch and hide the subtree from TalkBack and VoiceOver; a hardware
keyboard can still focus a control inside.

Give a `ScrollView` a name when its content has nothing to focus, such as a
row of cards. A keyboard or TalkBack user lands on the scroll area itself,
and TalkBack on React Native 0.89 says nothing there without one:

```tsx
<ScrollView horizontal role="region" accessibilityLabel="Sample cards">
```

On 0.87, TalkBack read the text inside instead. The `role` lets the Web
carry the name too.

`@hozo/behaviors` carries the headless primitives that need real runtime behaviour — focus
management, keyboard handling, floating positioning, and hover delay groups.
`@hozo/patterns` builds stateful widgets on them with the WAI-ARIA keyboard
contract built in, on the Web and on Native; the
[Storybook](../../../storybook/) shows each one.

Every Storybook story is continuously checked against `axe-core` in CI,
catching automated regressions in contrast, structural ARIA syntax, and roles
with zero violations. Real screen readers read part of it weekly: NVDA and
VoiceOver over the Storybook patterns, and TalkBack over the Native demo app's
controls. iOS VoiceOver is not automated. Full conformance still requires
manual screen reader testing.

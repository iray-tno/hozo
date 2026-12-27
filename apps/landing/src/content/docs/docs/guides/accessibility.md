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

For an independent comparison of screens written by AI coding agents with Hozo
versus plain React and React Native, see the
[AI-written screen accessibility benchmark](../../migration/ai-accessibility-benchmark/).

## A change of language

Use `accessibilityLanguage` with a language tag for the part that changes:

```tsx
<Heading level={2}>
  Kumimono <Text accessibilityLanguage="ja">(組物)</Text>
</Heading>
```

On the Web this writes `lang="ja"`, with or without compilation. The browser
can choose a font for the language and a screen reader can switch voices.
React Native receives `accessibilityLanguage` unchanged. It supports the prop
on iOS only. A nested `Text` may be read as part of the surrounding paragraph;
check the whole phrase with VoiceOver rather than assuming a voice switch.

## Windows contrast themes

Windows has contrast themes for people who need strong contrast. In one, the
browser drops every background fill and draws text and borders in a few colours
the person chose. A state that is only a fill is then lost.

`@hozo/ui` keeps what its components say there: what is chosen, on, disabled or
focused, how far a bar is filled, and the edge of a button, badge or tooltip.

In your own classes, `web:forced-colors:` holds a style for that mode alone. A
fill stays when it names one of the theme's colours:

```tsx
<View className="h-2 bg-emerald-600 web:forced-colors:bg-[Highlight]" />
```

`Highlight` is the theme's colour for what is chosen, with `HighlightText` for
the words on it; `CanvasText` is its text and `GrayText` what is disabled. A
state that adds a border or an outline needs nothing extra, because both are
kept. One that only changes their colour does.

CI draws the components in Chrome's emulation of the mode, light and dark, and
compares their states by their pixels. It has not been checked on Windows itself.

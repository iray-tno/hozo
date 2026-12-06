# 16. A line break and a link inside text: `whitespace-pre-wrap`, `LineBreak`, and a link that becomes text inside text

**Status:** decided
**Date:** 2026-12-06
**Issue:** #2585

## Why

Two things a sentence needs had no way to be written so they match on the
Web and on React Native.

- **A line break.** React Native's `Text` breaks at every `\n` and keeps
  runs of spaces. Hozo sets no `white-space` on the Web, so the browser's
  `normal` collapses a `\n` into a space. A runtime string with newlines
  silently draws differently: a multiline input's value shown back, an
  address, an agent's reply. The ways to match them were all closed:
  - `whitespace-pre-line` and `whitespace-pre-wrap` are refused on Native;
  - `<br>` cannot be written where Native loads the module
    ([decision 010](010-primitives-not-tags.md));
  - JSX drops newlines from literal text, and `{'\n'}` collapses on the Web.
- **A link in a sentence.** `<Paragraph>See <Link href>docs</Link>.</Paragraph>`
  compiles on Native to a `Pressable`, a View, inside the `Text`. A View
  inside `Text` is an inline box. It cannot wrap with the line, and a screen
  reader meets it as a separate element instead of as a link in the sentence.

The case that found both is `@hozo/ui/markdown` (#2566): an agent's hard
break shows on Native and vanishes on the Web, and a link cannot be drawn in
a paragraph on Native at all.

## Evidence (`react-native@0.87.1`)

- **React Native's text has no whitespace control.**
  - `Libraries/Text/` has no whitespace handling. A string reaches the
    platform's text layout as written: Android `Spannable`, iOS
    `NSAttributedString`. Both break at `\n` and keep spaces.
  - Hozo's IR records `pre`, `pre-line`, `pre-wrap` and `break-spaces` as
    refused for that reason (`crates/hozo_ir/src/values.rs:1295-1296`).
- **A nested `Text` with the link role is a link to the platform.**
  - Android: a fragment whose role (or `accessibilityRole`) is `link` gets a
    `ClickableSpan` (`ReactAndroid/.../views/text/TextLayoutManager.kt:279-289`).
    `ReactTextViewAccessibilityDelegate.kt:294-305` turns each such span into
    a virtual view, which is what TalkBack's links menu lists.
  - iOS: `React/Fabric/Mounting/ComponentViews/Text/RCTParagraphComponentAccessibilityProvider.mm:76-107`
    makes an accessibility element with `UIAccessibilityTraitLink` for every
    fragment whose role is `link`, which is what the VoiceOver rotor lists.
  - Both key on the role alone. `onPress` makes the fragment respond to
    touch; the role is what makes it a link.
- **A component can know it is inside text.** `react-native`'s `index.js:146-147`
  exports `unstable_TextAncestorContext`, true below a `Text`.
- **Hozo's link is a Pressable.** `HozoLink` renders `hozoLinkComponent ?? Pressable`
  (`packages/primitives/src/link.native.tsx:65`). No route gives it a `Text`
  host.

## Decision

1. **Newlines in data: `whitespace-pre-wrap`.**
   - It is accepted on a Native text element and emits nothing there, because
     it is what Native already does. On the Web it is the CSS it names.
   - `<Text className="whitespace-pre-wrap">{note}</Text>` then breaks and
     spaces the same on both.
   - `pre-line` stays refused. It collapses spaces, and Native cannot
     collapse spaces in a runtime string with a style. Its message names
     `pre-wrap`.
   - `pre` and `break-spaces` stay refused too: React Native cannot turn
     wrapping off without `numberOfLines`, and has no `break-spaces`.
2. **No class still differs, and that is left alone.**
   - With no `white-space` class, Native breaks at `\n` and the Web collapses
     it. Making either side follow the other would change every existing
     screen on that side.
   - Literal JSX text never carries a `\n`, so only runtime strings meet the
     difference. Those are the strings an author knows may hold newlines.
3. **A break written in JSX: `LineBreak` in `@hozo/core`.**
   - On the Web it is `<br>`. On Native it is the string `"\n"`.
   - It is a component, not something the compiler rewrites. A break is
     often placed in JSX that the build cannot see into text: a function
     that returns inline children, as Markdown's renderer does. A component
     behaves the same wherever it lands.
   - Outside text on Native it fails as a bare string does, with React
     Native's own error, because there is no line there to break.
4. **A `Link` inside text becomes text.**
   - `HozoLink` reads `unstable_TextAncestorContext`. Inside a `Text` it
     renders a nested `Text` with `accessibilityRole="link"` and the same
     `onPress`, so it wraps with the line and the platform lists it as a
     link. Outside text it stays a `Pressable`, as before.
   - It is decided at run time for the same reason as `LineBreak`: the build
     often cannot see that the link's parent is text.
   - A nested `Text` has no hover or focus, and a link inside text drops
     `hozoLinkComponent`. A link in a sentence on Native therefore has no
     state styles; its resting classes still apply.
   - The context is `unstable_`. If a React Native release removes it, the
     link falls back to the `Pressable` it is today, and a test that pins
     the export says so first.

## Enough evidence

- **`whitespace-pre-wrap` and `LineBreak`:** the compiler output and a
  render on both platforms, and the conformance numbers. Neither changes
  what React Native draws: `pre-wrap` emits nothing there, and `LineBreak`
  is the `"\n"` a string already carries. So the device behaviour is React
  Native's own, cited above, and a device run would measure React Native
  rather than Hozo.
- **The link inside text:** TalkBack on the Android emulator (the `talkback`
  job) lists it as a link. iOS rests on the source cited above until an
  iOS screen reader run exists.

## Rejected

- **Lowering `LineBreak` and the inline link in the compiler.** Lowering
  would cover only JSX whose text parent the build can see, and the case
  that needs it most cannot be seen.
- **A Web default of `white-space: pre-line`.** It would match Native for
  newlines but change existing Web screens, and still differ on runs of
  spaces.
- **Accepting `pre-line` on Native as `pre-wrap`.** It would be accepted and
  then draw spaces differently. A refusal that names `pre-wrap` is honest.
- **Listing a paragraph's links after it.** It was #2566's fallback in case
  links inside text were unreachable. The platform code above says they
  are reachable, and the TalkBack run checks it.

## Reopen when

- React Native gains a whitespace style, or removes `unstable_TextAncestorContext`
  without a replacement.
- A real screen shows that the remaining difference with no class (point 2)
  harms someone.

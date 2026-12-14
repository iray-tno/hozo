---
title: "What Hozo does not do yet"
description: "Where to expect manual migration, styling differences and gaps in Native device evidence."
---

Use this page to decide what to check before adopting Hozo. For the
measured coverage of a specific API or styling feature, start with the
[Conformance Matrix](../../conformance/).

## Migrating an existing app

Hozo does not rewrite an entire React Native app. The
[Migration Audit](../migration/migration-audit/) identifies migration work.
`npx @hozo/cli dry-fit . --fix` prints a diff for supported import moves,
such as moving `Platform` and `Keyboard` to `@hozo/rn-compat`. It does not
edit the checkout unless you add `--write`. Components and dependencies
outside that rewrite still need review.

## Styling and layout

Web and Native have different layout and rendering engines. Native Grid
is a subset, and not every Tailwind utility or variant yields a Native
style. Check the [Tailwind guide](../guides/tailwind/) and the matrix before
depending on a Web-only effect. The matrix uses the
[committed conformance snapshot](https://github.com/iray-tno/hozo/blob/main/packages/tailwind-conformance/snapshot.json),
so this page does not keep a separate set of counts.

## Native device and accessibility evidence

Hozo's [Native integration workflow](https://github.com/iray-tno/hozo/blob/main/.github/workflows/native.yml)
checks an Android emulator and an iOS simulator. Selected interactions
also have automated speech evidence (Web NVDA/VoiceOver and Android
TalkBack). A build, an accessibility-tree check and speech on real hardware
are different checks. Test the device, input method and screen reader
that your app needs; in particular, do not infer iOS VoiceOver speech
from a simulator tree.

Native CodeBlock and Splitter behaviour on physical devices remains
unverified. That includes touch and responder delivery, screen-reader
interactions, and CodeBlock's app-supplied clipboard.
[#1277](https://github.com/iray-tno/hozo/issues/1277) was closed as a
deferral, not as a validation pass.

## Large Native code blocks

Give long [CodeBlock](../components/code-block/) content a `maxHeight` so
it can window. The [Android emulator measurement](https://github.com/iray-tno/hozo/blob/main/docs/measurements/code-block-android.md)
did not establish a 60 Hz budget for long blocks. See the measurement
for the tested counts and the comparison against plain text. A long block
still mounts several times slower than plain text: the time is in the
native views, one per coloured token, and
[#1420](https://github.com/iray-tno/hozo/issues/1420) closed with that
traced but not reduced.

## Maps

`@hozo/maps` has run on an Android emulator and an iOS simulator.
Spoken screen-reader output has not been checked
([#2637](https://github.com/iray-tno/hozo/issues/2637)). On Android,
`Marker.onPress` worked, but a nested `Pressable` did not receive the tap.
Only the list exposed the marker's name
([#2636](https://github.com/iray-tno/hozo/issues/2636)). Label each
`Marker` and put separate controls in a `Popup`. See
[Maps](../graphics-and-media/maps/).

## NitroUI

`@hozo/nitro-ui` emits no accessibility props, because NitroUI has none yet
([#2619](https://github.com/iray-tno/hozo/issues/2619)). Its output is not
usable by screen-reader users. See [NitroUI](../renderers/nitro-ui/).

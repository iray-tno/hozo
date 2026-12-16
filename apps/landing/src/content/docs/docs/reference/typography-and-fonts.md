---
title: "Typography & Font Assets (@hozo/typography)"
description: "Semantic text formatting, accessible CJK ruby annotations, inherited relative scaling, and static font asset manifests."
sidebar:
  order: 5
---

`@hozo/typography` provides Hozo's text-level semantics, accessible CJK ruby annotations, and static font registration manifests across Web, iOS, and Android.

```tsx
import {
  Code,
  Del,
  Emphasis,
  Heading,
  LineBreak,
  Link,
  Mark,
  NoBreak,
  Paragraph,
  Ruby,
  RubyText,
  Small,
  Strong,
  Sub,
  Sup,
  Text,
  Underline,
} from '@hozo/typography'
```

All typography primitives are re-exported from `@hozo/core` and lowered at build time (see the [Primitives reference](../primitives/) for the exact Web and React Native output of each tag).

## Accessible CJK Ruby (`Ruby` & `RubyText`)

On the Web, `<Ruby>` and `<RubyText>` compile to native `<ruby>` and `<rt>` elements. On React Native, which has no ruby layout engine, Hozo renders visual furigana above the base characters while using `accessibilityLabel` on `<Ruby>` so VoiceOver and TalkBack read the word once rather than speaking the kanji and the kana reading back-to-back:

```tsx
<Ruby accessibilityLabel="かんじ">
  漢字<RubyText>かんじ</RubyText>
</Ruby>
```

## Non-breaking runs (`NoBreak`)

`<NoBreak>` compiles to `<span style={{ whiteSpace: 'nowrap' }}>` on the Web and automatically converts ASCII spaces into non-breaking Unicode spaces (`\u00A0`) on React Native so units and compound terms (`100 km/h`, `React Native`) stay together across line wraps.

## Line breaks (`LineBreak` and `whitespace-pre-wrap`)

React Native's `Text` breaks at every newline and keeps runs of spaces; a browser collapses both unless told otherwise. Two ways to make them agree ([decision 016](https://github.com/iray-tno/hozo/blob/main/docs/decisions/016-breaks-and-links-inside-text.md)):

- **A break you write:** `<LineBreak />` inside text is a `<br>` on the Web and a newline on React Native. It is a component, so it also works in inline children built at run time.
- **Newlines in data** -- an address, a multiline input's value shown back, an agent's reply: put `whitespace-pre-wrap` on the text. Native already behaves that way, so it emits nothing there. `whitespace-pre-line` is refused on Native, which cannot collapse spaces.

With neither, a newline in a string breaks on Native and becomes a space on the Web.

## Where Japanese lines break

Closing punctuation such as `。` and `」` stays off the start of a line on every platform without any class. Two classes on a `Text` ask for more:

```tsx
<Text className="[line-break:strict]">コンピューターセッション</Text>
<Text className="[word-break:auto-phrase]">今日はとても良い天気なので</Text>
```

- **`[line-break:strict]`** also keeps small kana and `ー` off the start of a line. `loose` and `normal` work too.
- **`[word-break:auto-phrase]`** breaks between phrases: 今日は / とても良い / 天気なので.

On the Web both are the CSS they name. On Android they need React Native 0.89 and Android 13, and breaking by phrase also needs the device or app language to be Japanese. iOS has neither, so it keeps its own rules. The compiler warns about this rather than stopping the build. A variant such as `md:` cannot switch them on React Native.

## Links in a sentence

A `Link` inside text on React Native is a nested `Text` with the link role, not a pressable box: it wraps with the line, and TalkBack and VoiceOver list it among the text's links. A nested `Text` has no hover or focus, so state classes such as `active:` read at rest there ([decision 016](https://github.com/iray-tno/hozo/blob/main/docs/decisions/016-breaks-and-links-inside-text.md)).

## Static font manifests (`@hozo/typography/fonts`)

Font selection (`fontFamily`) and font registration are separate concerns. `@hozo/typography/fonts` lets you declare your font inventory once without side effects at module import time, and derive Web `@font-face` CSS, compiler diagnostics, Expo config plugin options, and bare React Native registration plans from that single manifest:

```ts
// src/fonts.ts
import {
  createFontAvailability,
  createFontFaceCss,
  defineFonts,
  fontFamily,
} from '@hozo/typography/fonts'

export const fonts = defineFonts({
  body: {
    family: 'Inter',
    nativeFamily: { ios: 'InterVariable', android: 'inter' },
    faces: [
      {
        sources: {
          web: [{ url: new URL('./Inter.woff2', import.meta.url).href, format: 'woff2' }],
          ios: './assets/Inter.ttf',
          android: './assets/Inter.ttf',
        },
        weight: '100 900',
      },
    ],
  },
})
```

### Connecting the manifest to your build and native projects

1. **Bundler integration (Web CSS + compile-time diagnostics):**
   ```ts
   hozo({
     fontFaceCss: createFontFaceCss(fonts),
     fontAvailability: createFontAvailability(fonts),
   })
   ```
   When `fontAvailability` is provided, the compiler checks literal managed font declarations and emits `FONT_FAMILY_NOT_REGISTERED` or `FONT_VARIANT_NOT_REGISTERED` when a component requests a weight, style, or platform that your manifest does not provide.
2. **Expo (`@hozo/typography/fonts/expo`):** pass `createExpoFontOptions(fonts)` to the official `expo-font` plugin in `app.config.ts`.
3. **Bare React Native (`@hozo/typography/fonts/native`):** call `createNativeFontPlan(fonts, 'ios' | 'android')` to inspect or assert the exact `files` and `families` descriptors your native project must link.
4. **Migration Audit (`hozo dry-fit`):** export `JSON.stringify(createFontAvailability(fonts))` and pass `--font-availability hozo-font-availability.json` to audit an entire repository for unregistered font variants.

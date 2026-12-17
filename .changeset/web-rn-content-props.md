---
'@hozo/compiler': patch
'@hozo/core': patch
'@hozo/engine': patch
'@hozo/primitives': patch
'@hozo/typography': patch
---

Make four React Native spellings work on the Web:

- `<Pressable style={({ pressed }) => …}>` keeps its style, and a child written as `{({ pressed }) => …}` is drawn.
- `<ScrollView contentContainerStyle>` styles the content, including `gap`, `alignItems` and `flexGrow`. It used to reach the page as an HTML attribute. `contentInset`, `bounces` and the platform scroller's other props no longer do either.
- `{'\n'}` in a `Text`, `Paragraph` or `Heading` is a line break, and so is one in a string from your data. `whitespace-*` classes still decide.
- A `ScrollView` given callbacks or a spread can be scrolled from the keyboard, as a plain one could.

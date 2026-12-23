// `@hozo/ui/markdown`: a Markdown string that arrives at runtime, such as an
// agent's reply, drawn with Hozo's own headings, lists, quotes and CodeBlock.
// Its classes are compiled with the rest of `@hozo/ui`, so the text decides
// what each part is and never how it looks.

import { View } from '@hozo/primitives'
import { Markdown } from '@hozo/ui/markdown'
import type { Meta, StoryObj } from '@storybook/react-vite'

const REPLY = `## Release 0.7

The **charts** now cut _long category names_ to fit, so a phone keeps room for
the drawing. Run \`pnpm test\` before you upgrade.

1. Update every \`@hozo/*\` package together.
2. Rebuild, then check the charts on a narrow screen.

- [x] Web
- [x] React Native

> A name cut short keeps its full text for screen readers.

\`\`\`sh
pnpm up "@hozo/*@0.7.0"
\`\`\`

Raw <b>HTML</b> is dropped, never drawn.`

function Reply({ text }: { text: string }) {
  return (
    <View className="max-w-xl w-full bg-hozo-surface p-6">
      <Markdown>{text}</Markdown>
    </View>
  )
}

const meta = {
  title: 'UI/Markdown',
  component: Reply,
} satisfies Meta<typeof Reply>

export default meta

/** A whole reply: a heading, inline marks, both kinds of list, a quote and code. */
export const Default: StoryObj<typeof meta> = {
  args: { text: REPLY },
}

/**
 * The reply cut off partway through a list item, as a stream delivers it. The
 * second item's `**` has not been closed yet, so it shows as typed rather than
 * turning the rest of the text bold.
 */
export const PartwayThroughAStream: StoryObj<typeof meta> = {
  args: {
    text: `## Release 0.7

1. Update every \`@hozo/*\` package together.
2. Rebuild, then **check the charts`,
  },
}

/**
 * Tables: one that fits, with a column aligned each way, and one too wide for
 * its box, which scrolls sideways on its own.
 */
export const Tables: StoryObj<typeof meta> = {
  args: {
    text: `| Plan | Seats | Price |
| :-- | :-: | --: |
| Free | 1 | $0 |
| **Team** | \`20\` | $49.00 |

| Package | Compatibility | Accessibility | Documentation | Screenshots |
| --- | --- | --- | --- | --- |
| @hozo/charts | React-Native-0.87 | keyboard-and-touch | documentation-site | light-and-dark |`,
  },
}

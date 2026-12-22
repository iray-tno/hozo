import { Text, View } from '@hozo/core'
import { Button } from '@hozo/ui'
import { Markdown } from '@hozo/ui/markdown'
import { useEffect, useState } from 'react'

const reply = `## Release 0.7

The **charts** now cut _long category names_ to fit, so a phone keeps room for
the drawing. Run \`pnpm test\` before you upgrade.

1. Update every \`@hozo/*\` package together.
2. Rebuild, then check the charts on a narrow screen.

- [x] Web
- [x] React Native

| Package | Web | React Native |
| :-- | :-: | --: |
| \`@hozo/ui\` | yes | 0.87 and later |
| \`@hozo/charts\` | yes | **needs** \`react-native-svg\` |

> A name cut short keeps its full text for screen readers.

\`\`\`sh
pnpm up "@hozo/*@0.7.0"
\`\`\`

Raw <b>HTML</b> is dropped, never drawn.`

export function MarkdownDemo() {
  // How much of the reply has "arrived". Starts complete, so the page and
  // the device screenshots show the whole reply.
  const [shown, setShown] = useState(reply.length)
  useEffect(() => {
    if (shown >= reply.length) return
    const timer = setTimeout(() => setShown((at) => Math.min(reply.length, at + 6)), 30)
    return () => clearTimeout(timer)
  }, [shown])
  return (
    <View className="w-full gap-4">
      <View className="flex-row items-center gap-3">
        <Button size="sm" onPress={() => setShown(0)} disabled={shown < reply.length}>
          Replay as a stream
        </Button>
        <Text className="text-sm text-hozo-text-muted">
          {shown < reply.length ? 'Streaming…' : 'Complete'}
        </Text>
      </View>
      <Markdown>{reply.slice(0, shown)}</Markdown>
    </View>
  )
}

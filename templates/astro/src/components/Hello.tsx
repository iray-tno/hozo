import { Heading, Paragraph, View } from '@hozo/core'

export function Hello() {
  return (
    <View className="gap-2 p-8">
      <Heading level={1} className="text-3xl font-bold text-brand">
        Hello, Hozo
      </Heading>
      <Paragraph>Rendered at build time, with no JavaScript.</Paragraph>
    </View>
  )
}

import { Heading, Paragraph, View } from '@hozo/core'

import { Counter } from './counter'

// A server component: it renders to HTML with compiled classes and no
// client JavaScript of its own. Only the counter is sent to the browser.
export default function Page() {
  return (
    <View className="gap-4 p-8">
      <Heading level={1} className="text-3xl font-bold text-brand">
        Hello, Hozo
      </Heading>
      <Paragraph className="text-gray-600">Compiled by Hozo, served by Next.js.</Paragraph>
      <Counter />
    </View>
  )
}

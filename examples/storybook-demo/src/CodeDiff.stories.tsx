import { View } from '@hozo/core'
import { CodeDiff } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CodeDiffDemo } from '../../../apps/landing/src/examples/ui/CodeDiffDemo.tsx'

const meta = { title: 'UI/CodeDiff', component: CodeDiffDemo } satisfies Meta<typeof CodeDiffDemo>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Split: Story = {
  render: () => (
    <View className="w-full max-w-2xl">
      <CodeDiff
        title="src/config.ts"
        oldText={'const port = 3000\nconst tls = false\nexport { port, tls }'}
        newText={'const port = 8080\nconst tls = true\nexport { port, tls }'}
        defaultView="split"
      />
    </View>
  ),
}

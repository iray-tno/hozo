// `@hozo/ui`'s ContextMenu (#2657): a region with a menu of its own. Closed,
// it is only the region -- a reader hears the invoice and the button inside
// it, and nothing that says a menu is there, which is why its actions also
// need a visible home. Shift+F10 on the button opens the same menu `Menu`
// opens.

import { Button, Text, View } from '@hozo/primitives'
import { ContextMenu } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'

function Invoice() {
  return (
    <View className="max-w-xl w-full bg-hozo-surface p-6">
      <ContextMenu
        accessibilityLabel="Actions for invoice 1042"
        items={[
          { label: 'Copy number' },
          { label: 'Download PDF' },
          { label: 'Delete', disabled: true },
        ]}
      >
        <View className="gap-2 rounded-hozo-surface border border-hozo-border p-4">
          <Text className="text-sm font-semibold text-hozo-text">Invoice 1042</Text>
          <Button className="self-start rounded-hozo-control border border-hozo-border-strong px-3 py-1 text-sm text-hozo-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hozo-focus">
            Open invoice
          </Button>
        </View>
      </ContextMenu>
    </View>
  )
}

const meta = {
  title: 'UI/ContextMenu',
} satisfies Meta

export default meta

export const Default: StoryObj = { render: () => <Invoice /> }

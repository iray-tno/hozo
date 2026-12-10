import { Text, View } from '@hozo/core'
import { Button, ContextMenu } from '@hozo/ui'
import { useState } from 'react'

export function ContextMenuDemo() {
  const [last, setLast] = useState('Nothing yet')
  return (
    <View className="gap-3">
      <ContextMenu
        accessibilityLabel="Actions for invoice 1042"
        items={[
          { label: 'Copy number', onSelect: () => setLast('Copied 1042') },
          { label: 'Download PDF', onSelect: () => setLast('Downloading 1042.pdf') },
          { label: 'Delete', disabled: true },
        ]}
      >
        <View className="gap-2 rounded-hozo-surface border border-hozo-border bg-hozo-surface-sunken p-4">
          <Text className="text-sm font-semibold text-hozo-text">Invoice 1042</Text>
          <Text className="text-sm text-hozo-text-body">
            Right-click, press Shift+F10, or long-press on a phone.
          </Text>
          <Button size="sm" className="self-start" onPress={() => setLast('Opened 1042')}>
            Open invoice
          </Button>
        </View>
      </ContextMenu>
      <Text className="text-sm text-hozo-text-body">Last action: {last}</Text>
    </View>
  )
}

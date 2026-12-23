import { Text, View } from '@hozo/core'
import { AlertDialog, Button } from '@hozo/ui'
import { useState } from 'react'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export function AlertDialogDemo() {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState('The project is here.')
  return (
    <View className="gap-3">
      <Button tone="danger" className="self-start" onPress={() => setOpen(true)}>
        Delete project
      </Button>
      <Text className="text-sm text-hozo-text-body">{status}</Text>
      <AlertDialog
        open={open}
        title="Delete this project?"
        description="Every build and report goes with it. This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep project"
        tone="danger"
        onConfirm={async () => {
          await wait(1000)
          setStatus('The project was deleted.')
          setOpen(false)
        }}
        onCancel={() => setOpen(false)}
      />
    </View>
  )
}

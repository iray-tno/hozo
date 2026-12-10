import { View } from '@hozo/core'
import { Button, Toaster, ToastProvider, useToast } from '@hozo/ui'

function Actions() {
  const toast = useToast()
  return (
    <View className="flex-row flex-wrap gap-2">
      <Button size="sm" onPress={() => toast.show('Changes saved')}>
        Save
      </Button>
      <Button
        size="sm"
        onPress={() =>
          toast.show('Draft deleted', {
            action: { label: 'Undo', onPress: () => toast.show('Draft restored') },
          })
        }
      >
        Delete draft
      </Button>
      <Button
        size="sm"
        onPress={() => toast.show('Could not reach the server', { tone: 'danger' })}
      >
        Go offline
      </Button>
    </View>
  )
}

export function ToastDemo() {
  return (
    <ToastProvider>
      <Actions />
      <Toaster />
    </ToastProvider>
  )
}

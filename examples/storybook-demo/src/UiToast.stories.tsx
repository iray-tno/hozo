// `@hozo/ui`'s Toaster (#2657): the pattern's toasts with a theme. Two are
// shown on load and kept until dismissed, so the reading order does not
// depend on a clock: one with an Undo action, one in the danger tone, each
// said once from its live region and not again from the list.

import { View } from '@hozo/primitives'
import { Button, Toaster, ToastProvider, useToast } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useRef } from 'react'

function Page() {
  const toast = useToast()
  const shown = useRef(false)
  useEffect(() => {
    if (shown.current) return
    shown.current = true
    toast.show('Draft deleted', {
      duration: Number.POSITIVE_INFINITY,
      action: { label: 'Undo', onPress: () => toast.show('Draft restored') },
    })
    toast.show('Could not reach the server', {
      tone: 'danger',
      duration: Number.POSITIVE_INFINITY,
    })
  }, [toast])
  return (
    <View className="max-w-xl w-full bg-hozo-surface p-6">
      <Button onPress={() => toast.show('Changes saved')}>Save</Button>
    </View>
  )
}

const meta = {
  title: 'UI/Toast',
} satisfies Meta

export default meta

export const Default: StoryObj = {
  render: () => (
    <ToastProvider>
      <Page />
      <Toaster />
    </ToastProvider>
  ),
}

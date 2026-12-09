// Toasts (#2657): messages nobody asked for, that leave by themselves.
//
// The things to hear: a new message is said once, from a live region that
// was in the page before it, and not again from the toast; focus never moves
// to a toast; the list is a landmark named "Notifications" (F8 reaches it);
// each dismiss button says which message it dismisses. The two toasts here
// are kept until dismissed, so the reading order does not depend on a clock.

import { ToastProvider, ToastViewport, useToast } from '@hozo/patterns'
import { Button, View } from '@hozo/primitives'
import { Heading, Paragraph } from '@hozo/typography'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useRef } from 'react'

const BUTTON =
  'rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600'
const LIST = 'fixed bottom-4 end-4 flex w-80 flex-col gap-2'
const TOAST =
  'flex flex-row items-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 shadow-lg'
const DANGER = 'border-red-700 bg-red-50 text-red-900'
const ACTION =
  'min-h-6 rounded px-2 font-semibold text-indigo-700 underline focus-visible:outline-2 focus-visible:outline-indigo-600'
const DISMISS =
  'inline-flex size-6 items-center justify-center rounded text-slate-700 hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-indigo-600'

function Inbox() {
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
    <View className="max-w-xl space-y-4 rounded-2xl bg-white p-8">
      <Heading level={1} className="text-2xl font-bold text-slate-900">
        Toast
      </Heading>
      <Paragraph className="text-slate-700">
        A message that leaves by itself, paused while you read or reach for it.
      </Paragraph>
      <Button className={BUTTON} onPress={() => toast.show('Saved')}>
        Save
      </Button>
    </View>
  )
}

function Toasts() {
  return (
    <ToastProvider>
      <Inbox />
      <ToastViewport
        className={LIST}
        toastClassName={TOAST}
        dangerToastClassName={DANGER}
        messageClassName="flex-1"
        actionClassName={ACTION}
        dismissClassName={DISMISS}
      />
    </ToastProvider>
  )
}

const meta = {
  title: 'Patterns/Toast',
} satisfies Meta

export default meta

export const Default: StoryObj = { render: () => <Toasts /> }

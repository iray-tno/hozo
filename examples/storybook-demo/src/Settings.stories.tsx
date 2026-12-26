import { Button } from '@hozo/ui'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { type NotificationPreferences, SettingsScreen } from './screens/settings'

function SettingsExample() {
  const [attempt, setAttempt] = useState(0)
  const [request, setRequest] = useState<{
    preferences: NotificationPreferences
    finish: (success: boolean) => void
  }>()
  function save(preferences: NotificationPreferences) {
    setAttempt((count) => count + 1)
    return new Promise<void>((resolve, reject) => {
      setRequest({
        preferences,
        finish(success) {
          setRequest(undefined)
          if (success) resolve()
          else reject(new Error('Example rejection'))
        },
      })
    })
  }

  return (
    <>
      <SettingsScreen initialPreferences={{ email: true, weeklySummary: false }} onSave={save} />
      {request ? (
        <>
          <Button onPress={() => request.finish(false)}>Reject save {attempt}</Button>
          <Button onPress={() => request.finish(true)}>
            {`Save email ${request.preferences.email ? 'on' : 'off'}, summary ${request.preferences.weeklySummary ? 'on' : 'off'}`}
          </Button>
        </>
      ) : null}
    </>
  )
}

const meta = {
  title: 'Screens/Settings',
  component: SettingsExample,
} satisfies Meta<typeof SettingsExample>

export default meta
export const Default: StoryObj<typeof meta> = {}

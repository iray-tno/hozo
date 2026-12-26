import { Heading, ScrollView, View } from '@hozo/core'
import { Alert, Button, Stack, Switch } from '@hozo/ui'
import { useRef, useState } from 'react'

export interface NotificationPreferences {
  email: boolean
  weeklySummary: boolean
}

export interface SettingsScreenProps {
  initialPreferences: NotificationPreferences
  onSave: (preferences: NotificationPreferences) => Promise<void>
}

export function SettingsScreen({ initialPreferences, onSave }: SettingsScreenProps) {
  const [draft, setDraft] = useState(initialPreferences)
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed' | 'saved'>('idle')
  const pending = useRef(false)
  const saving = status === 'saving'

  function change(key: keyof NotificationPreferences, checked: boolean) {
    if (pending.current) return
    setDraft((current) => ({ ...current, [key]: checked }))
    setStatus('idle')
  }

  async function save() {
    // Keep the button focusable so a failed request can be retried with Enter.
    // A second activation can arrive before React paints the busy state.
    if (pending.current) return
    pending.current = true
    setStatus('saving')
    try {
      await onSave({ ...draft })
      setStatus('saved')
    } catch {
      setStatus('failed')
    } finally {
      pending.current = false
    }
  }

  return (
    <ScrollView
      accessibilityLabel="Notification settings"
      className="flex-1 bg-hozo-surface web:focus-visible:outline-2 web:focus-visible:outline-hozo-focus"
    >
      <View className="w-full max-w-lg self-center gap-6 p-6">
        <Heading level={1} className="text-2xl font-bold text-hozo-text-body">
          Notifications
        </Heading>
        <Stack gap="normal">
          <Switch
            checked={draft.email}
            disabled={saving}
            onCheckedChange={(checked) => change('email', checked)}
          >
            Email notifications
          </Switch>
          <Switch
            checked={draft.weeklySummary}
            disabled={saving}
            onCheckedChange={(checked) => change('weeklySummary', checked)}
          >
            Weekly summary
          </Switch>
        </Stack>
        <Button onPress={save} accessibilityState={{ busy: saving }}>
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
        {status === 'failed' ? (
          <Alert tone="danger" live="assertive">
            Could not save changes. Try again.
          </Alert>
        ) : null}
        {status === 'saved' ? (
          <Alert tone="accent" live="polite">
            Changes saved.
          </Alert>
        ) : null}
      </View>
    </ScrollView>
  )
}

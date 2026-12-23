import { Heading, Text, View } from '@hozo/core'
import { AlertDialog, Badge, Button, Card, Field, Input, Select, Stack, Switch } from '@hozo/ui'
import { useState } from 'react'

const PLANS = [
  { value: 'free', label: 'Free' },
  { value: 'pro', label: 'Pro' },
]

export function AccountSettings() {
  const [name, setName] = useState('Ada Lovelace')
  const [plan, setPlan] = useState('free')
  const [digest, setDigest] = useState(true)
  const [confirming, setConfirming] = useState(false)
  const missing = name.trim() === ''

  return (
    <Card className="w-full max-w-md">
      <Stack gap="normal">
        <View className="flex-row items-center gap-2">
          <Heading level={2} className="font-medium text-hozo-text">
            Account
          </Heading>
          <Badge>{plan}</Badge>
        </View>
        <Field
          label="Name"
          description="Shown on your profile."
          error={missing ? 'Enter a name.' : undefined}
        >
          {(control) => <Input {...control} value={name} onChangeText={setName} />}
        </Field>
        <Field label="Plan">
          {(control) => (
            <Select {...control} options={PLANS} value={plan} onValueChange={setPlan} />
          )}
        </Field>
        <Switch checked={digest} onCheckedChange={setDigest}>
          Weekly summary
        </Switch>
        <View className="flex-row justify-end gap-2">
          <Button tone="danger" onPress={() => setConfirming(true)}>
            Delete account
          </Button>
          <Button tone="accent" disabled={missing}>
            Save
          </Button>
        </View>
      </Stack>
      <AlertDialog
        open={confirming}
        title="Delete your account?"
        description="This cannot be undone."
        confirmLabel="Delete"
        tone="danger"
        onConfirm={() => setConfirming(false)}
        onCancel={() => setConfirming(false)}
      />
      {digest ? (
        <Text className="pt-4 text-sm text-hozo-text-muted">Next summary: Monday.</Text>
      ) : null}
    </Card>
  )
}

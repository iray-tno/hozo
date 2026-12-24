import { View } from '@hozo/core'
import { Button, Field, Form, Input, useFormSubmit } from '@hozo/ui'
import { useState } from 'react'

function SendButton() {
  return <Button onPress={useFormSubmit()}>Send</Button>
}

export function ContactForm({ onSend }: { onSend: (email: string) => void }) {
  const [email, setEmail] = useState('')
  const [tried, setTried] = useState(false)
  const error = email.includes('@') ? undefined : 'Enter an email address.'

  function submit() {
    setTried(true)
    if (!error) onSend(email)
  }

  return (
    <View className="w-80 p-8">
      <Form accessibilityLabel="Contact" onSubmit={submit}>
        <Field label="Email" error={tried ? error : undefined}>
          {(control) => (
            <Input
              {...control}
              value={email}
              onChangeText={setEmail}
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
            />
          )}
        </Field>
        <SendButton />
      </Form>
    </View>
  )
}

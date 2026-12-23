import { View } from '@hozo/core'
import { Field, PasswordInput } from '@hozo/ui'
import { useState } from 'react'

export function PasswordInputDemo() {
  const [password, setPassword] = useState('')
  const short = password !== '' && password.length < 12
  return (
    <View className="w-full max-w-md">
      <Field
        label="New password"
        description="12 characters or more"
        error={short ? 'Use at least 12 characters.' : undefined}
      >
        {(control) => (
          <PasswordInput
            {...control}
            autoComplete="new-password"
            value={password}
            onChangeText={setPassword}
          />
        )}
      </Field>
    </View>
  )
}
